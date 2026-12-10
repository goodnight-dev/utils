# `mapInSequence`

> Call `step(item, index)` on each item in turn and resolve to what
> each call resolves to, in order: the collecting form of
> `inSequence`. Each step starts only after the one before it has
> settled; items are pulled one at a time, after the step before them
> settles; and the first failure stops the run, closes the source, and
> rejects. Synchronous and async iterables both work; synchronous
> items reach the step as they are, promises included. This file is
> repo-only — it is never published to npm.

## Chosen implementation

```ts
export async function mapInSequence<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  await runInSequence(items, step, (result) => {
    results.push(result);
  });
  return results;
}
```

The loop is `runInSequence`, in the repo-only `run-in-sequence.ts`,
which `forEachInSequence` calls without the callback:

```ts
export async function runInSequence<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
  onResult?: (result: R) => void,
): Promise<void> {
  let index = 0;
  if (isAsyncIterable(items)) {
    for await (const item of items) {
      const result = await step(item, index);
      onResult?.(result);
      index++;
    }
    return;
  }
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop -- Running each step only after the one before it settles is this loop's purpose; it is the package's one override, so callers need none.
    const result = await step(item, index);
    onResult?.(result);
    index++;
  }
}
```

**A loop of its own, not a drain of `inSequence`.** The obvious way to
collect a generator's results is to drain it (alternative 1), and an
earlier hand-written copy of this helper did just that. Every item
then goes through the async generator protocol: `next()` makes a
promise, the generator resumes, its result settles that promise, and
the drain awaits it, all on top of the step's own await. A plain loop
that awaits the step does none of that, and it is 1.46× faster over
the corpus.

**The package's one `no-await-in-loop` override.** Running each step
only after the one before it settles is what this loop is for, so the
`await` in its synchronous half carries the package's single override,
with the reason in the directive. The `for await` half needs none:
ESLint exempts an `await` inside `for await`, a loop that is
sequential by design, and `inSequence` needs none because it `yield`s
the step's promise rather than awaiting it (see
[`in-sequence.md`](./in-sequence.md)). Code that imports these
functions needs no override at all, which is the package's purpose:
one reasoned exception, here, instead of one in every repository that
runs steps in order.

**One loop for both functions.** `mapInSequence` and
`forEachInSequence` differ only in what happens to a result, so they
share the loop. That keeps the override at one site and the loop at
one copy in a bundle that imports both; loops of their own
(alternative 4) would need an override each. The sharing costs one
microtask turn per call and none per item: the public function is an
async function that awaits another. Over the corpus, whose six sources
average 67 items, loops of their own ran 1.02× faster, and the gap
shrinks as sources grow, since it is paid per call. The single
override is worth that.

**The same dispatch as `inSequence`.** An async iterable goes through
`for await` and a synchronous one through `for...of`, so synchronous
items reach the step as they are; [`in-sequence.md`](./in-sequence.md)
has the reasons.

## Alternatives considered

### 1. Drain `inSequence` with `for await`

```ts
const results: R[] = [];
for await (const result of inSequence(items, step)) {
  results.push(result);
}
return results;
```

Correct, and the form the generator invites. Rejected for the async
generator protocol it puts around every item, which makes it 1.46×
slower over the corpus. (eslint-plugin-unicorn asks for
`Array.fromAsync` in place of this loop, which is alternative 2.)

### 2. `Array.fromAsync(inSequence(items, step))`

The one-line form of alternative 1. Correct, at the same cost (1.46×
slower), and it needs an ES2026 runtime, where the package's other
code needs only ES2023, and TypeScript's `esnext` library, since
TypeScript 6.0 declares `Array.fromAsync` nowhere else.

### 3. `Array.fromAsync(items, step)`

The platform's own form of this function. Its mapping callback gets
the index, it pulls each item only after the callback's promise for
the one before has settled, and it closes the source when a callback
rejects: it matches the chosen implementation's pulls, steps, and
closing on the traced sources. Disqualified, though: it reaches a
synchronous source through the async-from-sync wrapper, which awaits
each item, so an item that is a promise reaches the step as its value,
as with `in-sequence.md`'s alternative 2.
[`map-in-sequence.alternatives.test.ts`](./map-in-sequence.alternatives.test.ts)
proves the divergence. It also needs the ES2026 runtime and the
`esnext` library, and it is 1.35× slower over the corpus, where most
sources are synchronous and pay the wrapper's turns.

### 4. Loops of its own

The shared loop copied in, pushing each result where the shared loop
calls `onResult`. Correct, and 1.02× faster over the corpus: it saves
the one turn per call that the shared loop spends. Rejected because
`forEachInSequence` would then need a loop of its own too, and each
loop its own `no-await-in-loop` override: two where the package has
one, to save about 0.16 µs per call.

### 5. `Promise.all(Array.from(items, step))`

Not an alternative but the opposite: every step starts at once. It is
the right tool when the steps may overlap, and the reason ESLint flags
an `await` in a loop. This function is for when they may not.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with
`pnpm bench packages/async/src/map-in-sequence.bench.ts`. The runnable
candidates live in
[`map-in-sequence.alternatives.ts`](./map-in-sequence.alternatives.ts);
their correctness is gated by
[`map-in-sequence.alternatives.test.ts`](./map-in-sequence.alternatives.test.ts).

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

| Implementation                            | hz (ops/s) |    RME | vs. chosen          |
| ----------------------------------------- | ---------: | -----: | ------------------- |
| **chosen** (the shared loop)              |     22,232 | ±0.36% | —                   |
| loops of its own (alt. 4)                 |     22,723 | ±0.38% | 1.02× faster        |
| drain `inSequence` (alt. 1)               |     15,211 | ±0.42% | chosen 1.46× faster |
| `Array.fromAsync(inSequence(…))` (alt. 2) |     15,206 | ±0.43% | chosen 1.46× faster |

Reference only (awaits promise items, never shipped):

| Implementation                          | hz (ops/s) |    RME | vs. chosen          |
| --------------------------------------- | ---------: | -----: | ------------------- |
| **chosen** (the shared loop)            |     22,303 | ±0.43% | —                   |
| `Array.fromAsync(items, step)` (alt. 3) |     16,521 | ±0.37% | chosen 1.35× faster |

Microtask turns, counted rather than timed: a counter re-queues itself
with `queueMicrotask` while a candidate runs, once over 100 items and
once over none, so the difference is the cost per item and the second
count the cost per call. The counts are deterministic and explain the
table:

| Implementation                          | per item: array | per item: async generator | per call: array | per call: async generator |
| --------------------------------------- | --------------: | ------------------------: | --------------: | ------------------------: |
| **chosen** (the shared loop)            |               2 |                         4 |               2 |                         4 |
| loops of its own (alt. 4)               |               2 |                         4 |               1 |                         3 |
| drain `inSequence` (alt. 1)             |               3 |                         5 |               2 |                         4 |
| `Array.fromAsync(inSequence(…))`        |               3 |                         5 |               3 |                         5 |
| `Array.fromAsync(items, step)`          |               4 |                         4 |               4 |                         4 |
| the step alone, awaited in a `for...of` |               2 |                         4 |               1 |                         3 |

Reading the tables:

- **The gaps are stable.** Over five rounds in the file's task order
  and five with it reversed, the chosen form led the drain of
  `inSequence` by 1.43× to 1.52×, `Array.fromAsync(inSequence(…))` by
  1.38× to 1.49×, and `Array.fromAsync(items, step)` by 1.33× to
  1.40×, while loops of their own ran from 1.01× slower to 1.03×
  faster (median 1.02× faster).
- **The chosen loop adds nothing per item.** It takes the same turns
  per item as the step awaited in a bare `for...of`. The drains pay
  one more for the generator protocol, and
  `Array.fromAsync(items, step)` two more for a synchronous source,
  the async-from-sync wrapper's; over an async generator it ties. The
  shared loop's one extra turn per call is the price of the single
  override.
- **What it does not buy.** A pass is 401 items, so the chosen form
  spends about 0.11 µs on an item, the step's own await included, and
  the drains about 0.16 µs. A step that does I/O takes microseconds to
  milliseconds, so in real use none of this shows in a profile. The
  speed is a tie-breaker: what rules out
  `Array.fromAsync(items, step)` is the promise items, and what rules
  out loops of their own is the second override.

## Gotchas

- **The first step starts during the call.** An async function runs
  synchronously until its first `await`, so for a synchronous source
  `mapInSequence(items, step)` pulls the first item and calls the step
  before it returns its promise. For an async source the first item
  arrives a turn later.
- **Results are kept until the end.** One per item, until the last
  step settles. For a long or endless source, use `forEachInSequence`,
  or loop over `inSequence` and handle each result as it comes.
- **A failure discards the results so far.** The promise rejects, and
  the results already collected go with it. When partial results
  matter, loop over `inSequence` and keep them as they come.
- **Items that are already promises are already running.** Stepping
  through an array of promises sequences only the waiting, not the
  work, which started when the promises were made. Step through the
  inputs and start each operation in the step instead.
