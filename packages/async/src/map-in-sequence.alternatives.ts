// Rejected mapInSequence implementations, kept runnable so the benchmark can
// substantiate the claims in `map-in-sequence.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `map-in-sequence.ts` and is the single source of truth; these exist only
// for comparison.

import { inSequence } from './in-sequence';
import { isAsyncIterable } from './is-async-iterable';

/**
 * `Array.fromAsync` as TypeScript's esnext library declares it, narrowed to
 * the two calls made here.
 */
interface ArrayFromAsync {
  readonly fromAsync: <T, R = Awaited<T>>(
    items: Readonly<AsyncIterable<T> | Iterable<T>>,
    mapper?: (item: Awaited<T>, index: number) => Promise<R>,
  ) => Promise<Awaited<R>[]>;
}

/**
 * The platform's `Array.fromAsync(items, step)`, which pulls lazily, awaits
 * each mapped value, passes the index, and closes the source on a rejection,
 * so it is `mapInSequence` built in. Disqualified: it reaches synchronous
 * items through the async-from-sync wrapper, which awaits each one, so an item
 * that is a promise reaches the step as its value; the parity test proves the
 * divergence. It also needs an ES2026 runtime and TypeScript's esnext library,
 * where this project targets ES2023.
 */
export async function mapInSequenceFromAsync<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: Awaited<T>, index: number) => Promise<R>,
): Promise<Awaited<R>[]> {
  if (!hasFromAsync(Array)) {
    throw new TypeError('This runtime has no Array.fromAsync.');
  }
  // eslint-disable-next-line @typescript-eslint/return-await -- a rejected alternative, kept as benchmarked; see map-in-sequence.bench.ts
  return Array.fromAsync(items, step);
}

/**
 * `Array.fromAsync` draining `inSequence`, the form the generator invites.
 * Correct: the generator yields settled results, which `Array.fromAsync` takes
 * as they are. Rejected for the cost of the generator protocol on every item
 * (see `mapInSequenceViaGenerator`), and for the ES2026 runtime and esnext
 * library it needs.
 */
export async function mapInSequenceFromAsyncGenerator<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): Promise<Awaited<R>[]> {
  if (!hasFromAsync(Array)) {
    throw new TypeError('This runtime has no Array.fromAsync.');
  }
  // eslint-disable-next-line @typescript-eslint/return-await -- a rejected alternative, kept as benchmarked; see map-in-sequence.bench.ts
  return Array.fromAsync(inSequence(items, step));
}

/**
 * Its own two loops, pushing each result itself, in place of the shared
 * `runInSequence` loop and its callback. Correct. Kept to measure what sharing
 * the loop costs: the per-result call is the only difference, and the second
 * copy of the loop needs a `no-await-in-loop` override of its own.
 */
export async function mapInSequenceOwnLoops<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  let index = 0;
  if (isAsyncIterable(items)) {
    for await (const item of items) {
      const result = await step(item, index);
      results.push(result);
      index++;
    }
    return results;
  }
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop -- a rejected alternative, kept as benchmarked; see map-in-sequence.bench.ts
    const result = await step(item, index);
    results.push(result);
    index++;
  }
  return results;
}

/**
 * Drain `inSequence` and collect what it yields: the form that reuses the
 * generator rather than sharing a loop. Correct. Rejected for its cost: every
 * item goes through the async generator protocol, a promise for each `next()`
 * and the ticks to resume the generator and to settle that promise, on top of
 * the step's own.
 */
export async function mapInSequenceViaGenerator<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): Promise<R[]> {
  const results: R[] = [];
  // eslint-disable-next-line unicorn/prefer-array-from-async -- TypeScript 6.0 declares Array.fromAsync only in its esnext library; mapInSequenceFromAsyncGenerator measures that form
  for await (const result of inSequence(items, step)) {
    results.push(result);
  }
  return results;
}

// TypeScript 6.0 declares Array.fromAsync only in its esnext library, which
// this project does not load; Node 22 and later ship it. The guard looks for it
// rather than asserting it is there.
function hasFromAsync(
  arrayConstructor: unknown,
): arrayConstructor is ArrayFromAsync {
  return (
    typeof arrayConstructor === 'function' &&
    'fromAsync' in arrayConstructor &&
    typeof arrayConstructor.fromAsync === 'function'
  );
}
