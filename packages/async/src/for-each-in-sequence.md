# `forEachInSequence`

> Call `step(item, index)` on each item in turn, for its effect: each
> step starts only after the one before it has settled, and what the
> steps resolve to is discarded. Items are pulled one at a time, after
> the step before them settles, and the first failure stops the run,
> closes the source, and rejects. Synchronous and async iterables both
> work; synchronous items reach the step as they are, promises
> included. This file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export async function forEachInSequence<T>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<unknown>,
): Promise<void> {
  await runInSequence(items, step);
}
```

It is the loop `mapInSequence` uses, `runInSequence` in
`run-in-sequence.ts`, called without a callback for the results. That
loop, why it is not a drain of `inSequence`, and why its synchronous
half carries the package's one `no-await-in-loop` override are in
[`map-in-sequence.md`](./map-in-sequence.md). What is particular to
this function:

**It keeps nothing per item.** No result is stored, so memory does not
grow with the number of items, and a long or endless async source (a
stream, a paged API, a queue) can be stepped through for as long as it
runs. That is the reason it is a function of its own rather than
`mapInSequence` with the result ignored (alternative 3).

**It accepts a step that resolves to anything.** The step's type is
`(item: T, index: number) => Promise<unknown>`, not `Promise<void>`:
what the promise resolves to is discarded, so there is nothing to
constrain. A step such as `(row) => database.insert(row)` that
resolves to the inserted row needs no wrapper. TypeScript does not let
a `Promise<Row>` stand in for a `Promise<void>`, the way it lets any
function stand in for one that returns `void`, so the narrower type
would only make callers write
`async (row) => { await database.insert(row); }`.

**It awaits the loop rather than returning its promise.** Returning
`runInSequence(...)` from an async function would resolve the
function's promise with another promise, which takes an extra job
before it settles. The `await` also keeps this function's frame in an
async stack trace.

## Alternatives considered

### 1. Drain `inSequence` and drop each result

```ts
for await (const _result of inSequence(items, step)) {
  // Each result is discarded.
}
```

Correct: it passes the parity test, calls and traces alike. Rejected
for the async generator protocol it puts around every item (a promise
for each `next()`, and the turns to resume the generator and settle
that promise), which makes it 1.54× slower over the corpus. It also
reads as a loop whose body was forgotten.

### 2. A promise chain

```ts
let chain: Promise<unknown> = Promise.resolve();
for (const item of items) {
  const itemIndex = index;
  chain = chain.then(async () => step(item, itemIndex));
  index++;
}
await chain;
```

The idiom from before `async` functions. The steps still run one at a
time and in order, but every item is pulled while the chain is built,
before the first step has settled. Disqualified: a source that the
steps extend is missed, an endless source never finishes building its
chain, and a failing step leaves every item already pulled and every
closure already made.
[`for-each-in-sequence.alternatives.test.ts`](./for-each-in-sequence.alternatives.test.ts)
proves the eager pull on a traced source. It makes the same calls as
the chosen implementation on the plain corpus, where it is 1.47×
slower: a closure and a promise per item, all made up front.

### 3. `await mapInSequence(items, step)`, ignoring the array

Correct: it is the same loop, with a callback and a push per item
added. Rejected because it keeps every result until the last step
settles: memory that grows with the number of items, without bound for
an endless source, for results nobody reads. Not benchmarked: the case
against it is memory, not speed.

### 4. `reduce` into a chain of awaits

```ts
await items.reduce(async (previous, item, index) => {
  await previous;
  await step(item, index);
}, Promise.resolve());
```

A common one-liner for arrays. It has alternative 2's flaw, since
`reduce` makes every link before the first step settles, it takes only
arrays, and it adds an async function call per item. Not benchmarked:
it is disqualified on the same grounds as alternative 2.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with
`pnpm bench packages/async/src/for-each-in-sequence.bench.ts`. The
runnable candidates live in
[`for-each-in-sequence.alternatives.ts`](./for-each-in-sequence.alternatives.ts);
their correctness is gated by
[`for-each-in-sequence.alternatives.test.ts`](./for-each-in-sequence.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-10, modules loaded natively (no Vite module runner), with
other work on the machine (load average 7 to 9 on 10 cores). Each run
calls the function over every source in the shared corpus in
[`async.fixtures.ts`](./async.fixtures.ts) (`ASYNC_INPUTS`: arrays, a
`Set`, a generator, and an async generator; 401 items in all) with
`addIndex`, a step that awaits one settled promise, the least a real
step awaits. Higher `hz` (passes over the corpus per second) is
better. Each table is the run nearest the median of five, in the bench
file's task order.

Correct candidates:

| Implementation               | hz (ops/s) |    RME | vs. chosen          |
| ---------------------------- | ---------: | -----: | ------------------- |
| **chosen** (the shared loop) |     23,441 | ±0.34% | —                   |
| drain `inSequence` (alt. 1)  |     15,270 | ±0.36% | chosen 1.54× faster |

Reference only (pulls every item up front, never shipped):

| Implementation               | hz (ops/s) |    RME | vs. chosen          |
| ---------------------------- | ---------: | -----: | ------------------- |
| **chosen** (the shared loop) |     23,575 | ±0.35% | —                   |
| promise chain (alt. 2)       |     16,074 | ±0.33% | chosen 1.47× faster |

Microtask turns, counted rather than timed: a counter re-queues itself
with `queueMicrotask` while a candidate runs, once over 100 items and
once over none, so the difference is the cost per item and the second
count the cost per call. They are deterministic and explain the
tables:

| Implementation                          | per item: array | per item: async generator | per call: array | per call: async generator |
| --------------------------------------- | --------------: | ------------------------: | --------------: | ------------------------: |
| **chosen** (the shared loop)            |               2 |                         4 |               2 |                         4 |
| drain `inSequence` (alt. 1)             |               3 |                         5 |               2 |                         4 |
| promise chain (alt. 2)                  |               4 |                         4 |               2 |                         4 |
| the step alone, awaited in a `for...of` |               2 |                         4 |               1 |                         3 |

Reading the tables:

- **The gaps are stable.** Over five rounds in the file's task order
  and five with it reversed, the chosen form led the drain of
  `inSequence` by 1.52× to 1.55× and the promise chain by 1.42× to
  1.51×.
- **The chosen loop adds nothing per item.** It takes the same turns
  per item as the step awaited in a bare `for...of`. The drain pays
  one more for the generator protocol, and the chain two more from an
  array, for the `then` callback and the async function around each
  step.
- **What it does not buy.** A pass is 401 items, so the chosen form
  spends about 0.11 µs on an item, the step's own await included, and
  the drain about 0.16 µs. A step that does I/O takes microseconds to
  milliseconds, so in real use the difference does not show in a
  profile. The speed is a tie-breaker: what rules out the promise
  chain is its eager pull, and the drain loses on speed alone.

## Gotchas

- **The first step starts during the call.** An async function runs
  synchronously until its first `await`, so for a synchronous source
  `forEachInSequence(items, step)` pulls the first item and calls the
  step before it returns its promise. For an async source the first
  item arrives a turn later.
- **An endless source never resolves.** The promise settles when the
  source ends or a step fails. To stop early, make the step throw, or
  loop over `inSequence` and `break`.
- **Constant memory is the function's share only.** It keeps nothing
  per item; a step that stores what it does, or a source that buffers,
  still grows.
- **Items that are already promises are already running.** Stepping
  through an array of promises sequences only the waiting, not the
  work, which started when the promises were made. Step through the
  inputs and start each operation in the step instead.
