# `inSequence`

> Call `step(item, index)` on each item in turn and yield what each
> call resolves to: an async generator for a `for await` loop in which
> running one step at a time is the point. Items are pulled lazily,
> one after each step settles and its result is taken, and leaving the
> loop early closes the source. Synchronous and async iterables both
> work; synchronous items reach the step as they are, promises
> included. This file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export async function* inSequence<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): AsyncGenerator<R, void, undefined> {
  let index = 0;
  if (isAsyncIterable(items)) {
    for await (const item of items) {
      yield step(item, index);
      index++;
    }
    return;
  }
  for (const item of items) {
    yield step(item, index);
    index++;
  }
}
```

Three decisions shape it.

**A generator, so the caller holds the loop.** The body runs only
while the caller waits for a result, which gives the laziness for
free: nothing is read from `items` before the first `next()`, and the
item after a result is pulled only when the caller asks for the next
one. That is what lets the steps feed the source, as a work queue
does: a step that pushes onto the queue it is draining is seen by the
next pull. Leaving the loop early reaches the source the same way. The
caller's `for await` calls the generator's `return`, which completes
the generator at its `yield`, and the inner loop closes the source on
the way out, with the same `IteratorClose` (or `AsyncIteratorClose`)
step that a `break` in any `for...of` takes. The language's loops
close the source on every abrupt exit (`break`, `return`, a throw, a
rejected step), so the function needs no `try`/`finally` of its own.

**Two loops, picked the way `for await` picks.** `isAsyncIterable`
looks for a `Symbol.asyncIterator` method, as `for await` does first.
An async iterable goes through `for await`; a synchronous one goes
through `for...of`. One `for await` loop would accept both
(alternative 2), but over a synchronous iterable `for await` wraps it
in an async-from-sync iterator that awaits every item before the loop
body sees it. An item that is itself a promise then reaches the step
as its value, which contradicts the type: an `Iterable<Promise<X>>`
promises the step a `Promise<X>`. The wrapper also costs every item
extra microtask turns (see Benchmarks).

**`yield step(...)`, not `yield await step(...)`.** In an async
generator, `yield` awaits its operand before it yields: the
specification evaluates `yield value` as
`AsyncGeneratorYield(? Await(value))`. So the step settles before its
result is handed out, and a rejection throws at the `yield`, inside
the loop, which closes the source. `yield await` (alternative 1)
awaits twice, and the second await, of a value already settled, still
costs a microtask turn per item. The single await is also why this
generator needs no `no-await-in-loop` override: the rule flags `await`
expressions, and a `yield` is not one. That is not a loophole.
typescript-eslint's `require-await` counts a `yield` of a promise in
an async generator as an await, and `no-await-in-loop` itself exempts
an `await` inside `for await`, a loop it treats as sequential by
design, as this generator is. The package's one override sits in the
loop behind `mapInSequence` and `forEachInSequence` (see
[`map-in-sequence.md`](./map-in-sequence.md)), where the `await` is a
real one.

## Alternatives considered

### 1. `yield await step(item, index)`

```ts
for (const item of items) {
  yield await step(item, index);
  index++;
}
```

The form most readers expect, and the form an earlier hand-written
copy of this helper used. Correct: it passes the parity test, results
and traces alike. Rejected because the second await buys nothing and
costs a microtask turn per item, 1.21× slower over the corpus, and
because in the synchronous loop it trips `no-await-in-loop`, so the
generator would carry an override of its own.

### 2. One `for await` loop for every source

```ts
for await (const item of items) {
  yield step(item, index);
  index++;
}
```

The shortest form, and correct for an async iterable. For a
synchronous one it is wrong in a way the types can see: its `step`
must accept `Awaited<T>` as well as `T`, because the async-from-sync
wrapper awaits each item first.
[`in-sequence.alternatives.test.ts`](./in-sequence.alternatives.test.ts)
disqualifies it on an array holding a promise, which reaches its step
as the promise's value. It agrees with the chosen implementation on
the plain corpus, where it is 1.37× slower: each synchronous item pays
the wrapper's extra turns.

### 3. Drive the iterator by hand

Getting the iterator with `items[Symbol.iterator]()`, calling `next()`
in a `while` loop, and closing the source in a `finally`. Rejected
without a benchmark, since it makes no speed claim: it is more code
for the same behavior, and easy to get wrong. The `finally` must call
`return` on an abrupt exit but not after the source finished on its
own, and not after the source's own `next()` threw; `for...of` and
`for await` already do exactly that.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with
`pnpm bench packages/async/src/in-sequence.bench.ts`. The runnable
candidates live in
[`in-sequence.alternatives.ts`](./in-sequence.alternatives.ts); their
correctness is gated by
[`in-sequence.alternatives.test.ts`](./in-sequence.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-10, modules loaded natively (no Vite module runner), with
other work on the machine (load average 7 to 9 on 10 cores). Each run
drains `inSequence` over every source in the shared corpus in
[`async.fixtures.ts`](./async.fixtures.ts) (`ASYNC_INPUTS`: arrays, a
`Set`, a generator, and an async generator; 401 items in all) with
`addIndex`, a step that awaits one settled promise, the least a real
step awaits. Higher `hz` (passes over the corpus per second) is
better. Each table is the run nearest the median of five, in the bench
file's task order.

Correct candidates:

| Implementation                 | hz (ops/s) |    RME | vs. chosen          |
| ------------------------------ | ---------: | -----: | ------------------- |
| **chosen** (`yield step(…)`)   |     14,943 | ±0.36% | —                   |
| `yield await step(…)` (alt. 1) |     12,388 | ±0.34% | chosen 1.21× faster |

Reference only (awaits promise items, never shipped):

| Implementation                                   | hz (ops/s) |    RME | vs. chosen          |
| ------------------------------------------------ | ---------: | -----: | ------------------- |
| **chosen** (`for...of` for a synchronous source) |     14,555 | ±0.42% | —                   |
| one `for await` for every source (alt. 2)        |     10,618 | ±0.40% | chosen 1.37× faster |

Microtask turns, counted rather than timed: a counter re-queues itself
with `queueMicrotask` while a candidate runs, once over 100 items and
once over none, so the difference is the cost per item and the second
count the cost per call. Each generator is drained with `for await`,
so the counts include the drain. They are deterministic and explain
the tables:

| Implementation                            | per item: array | per item: async generator | per call: array | per call: async generator |
| ----------------------------------------- | --------------: | ------------------------: | --------------: | ------------------------: |
| **chosen** (`yield step(…)`)              |               3 |                         5 |               2 |                         4 |
| `yield await step(…)` (alt. 1)            |               4 |                         6 |               2 |                         4 |
| one `for await` for every source (alt. 2) |               5 |                         5 |               4 |                         4 |
| the step alone, awaited in a `for...of`   |               2 |                         4 |               1 |                         3 |

Reading the tables:

- **The gaps are stable.** Over five rounds in the file's task order
  and five with it reversed, the chosen form led `yield await` by
  1.17× to 1.26× and one `for await` loop by 1.36× to 1.39×, so
  neither lead is the first-position bonus a task gets in a
  `bench.compare`.
- **They come from microtask turns.** `yield await` takes one turn per
  item more than the chosen form, from either kind of source: its
  second await. One `for await` loop takes two more per item from an
  array, the async-from-sync wrapper's, and ties the chosen form over
  an async generator, where the two run the same loop. Draining a
  generator costs a turn per item over the step alone, which is why
  `mapInSequence` and `forEachInSequence` do not drain this one.
- **What it does not buy.** A pass is 401 items, so the chosen form
  spends about 0.17 µs on an item, the step's own await included;
  `yield await` adds about 0.03 µs and `for await` about 0.06 µs. A
  step that does I/O takes microseconds to milliseconds, so in real
  use none of this shows in a profile. The speed is a tie-breaker:
  what rules out alternative 2 is the promise items, and what rules
  out alternative 1 is the override it would need.

## Gotchas

- **Nothing runs until the loop does.** `inSequence(items, step)` only
  makes the generator; no item is pulled and no step runs until the
  first `next()`. A generator that is never iterated does nothing.
- **Leaving the loop early finishes the source.** A generator source
  that has been closed cannot be resumed: a second `inSequence` over
  it yields nothing. An array has no `return` method, so it is
  unaffected and can be stepped through again from the start.
- **Items that are already promises are already running.** An array of
  promises is a set of operations that started when the promises were
  made; stepping through it in order sequences only the waiting. To
  run the operations one at a time, step through their inputs and
  start each operation in the step. And a promise that rejects before
  its turn comes is unhandled until then, which Node reports.
- **The source's own errors do not close it.** If the source's `next`
  throws, the error rejects the waiting `next()`, but the source's
  `return` is not called: the language treats an iterator whose `next`
  threw as finished. A generator source still runs its own `finally`
  blocks as the error unwinds it.
- **A step that throws behaves like one that rejects.** A step that
  throws before it returns a promise throws inside the generator, so
  the waiting `next()` rejects and the source is closed, exactly as
  for a rejection.
- **Calling `next()` again does not overlap the steps.** Async
  generators queue their requests: two `next()` calls made at once run
  the steps one after the other, all the same.
