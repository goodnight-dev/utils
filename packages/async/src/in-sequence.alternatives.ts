// Rejected inSequence implementations, kept runnable so the benchmark can
// substantiate the claims in `in-sequence.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `in-sequence.ts` and is the single source of truth; these exist only for
// comparison.

import { isAsyncIterable } from './is-async-iterable';

/**
 * One `for await` loop for both kinds of iterable, with no dispatch: the
 * shortest form. Disqualified: `for await` over a synchronous iterable awaits
 * each item before the loop body sees it, so an item that is a promise reaches
 * the step as its value, which is why its `step` must take `Awaited<T>` as
 * well as the `T` the items are. The parity test proves the divergence on
 * promise items; it also costs every synchronous item the async-from-sync
 * wrapper's extra ticks.
 */
export async function* inSequenceForAwait<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: Awaited<T> | T, index: number) => Promise<R>,
): AsyncGenerator<R, void, undefined> {
  let index = 0;
  for await (const item of items) {
    yield step(item, index);
    index++;
  }
}

/**
 * The chosen dispatch with an explicit `await` before each `yield`, the form a
 * reader may expect. Correct, since `yield` in an async generator awaits its
 * operand anyway. Rejected: the second await adds a tick per item, and in the
 * synchronous loop it trips `no-await-in-loop`, so the generator would need an
 * override of its own.
 */
export async function* inSequenceYieldAwait<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): AsyncGenerator<R, void, undefined> {
  let index = 0;
  if (isAsyncIterable(items)) {
    for await (const item of items) {
      yield await step(item, index);
      index++;
    }
    return;
  }
  for (const item of items) {
    // eslint-disable-next-line no-await-in-loop -- a rejected alternative, kept as benchmarked; see in-sequence.bench.ts
    yield await step(item, index);
    index++;
  }
}
