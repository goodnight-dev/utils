// Rejected forEachInSequence implementations, kept runnable so the benchmark
// can substantiate the claims in `for-each-in-sequence.md` and the parity test
// can prove which ones are actually correct. Repo-only: never re-exported from
// the barrel, never shipped in `dist`. The chosen implementation lives in
// `for-each-in-sequence.ts` and is the single source of truth; these exist
// only for comparison.

import { inSequence } from './in-sequence';
import { isAsyncIterable } from './is-async-iterable';

/**
 * The idiom from before `async` functions: chain each step onto the last with
 * `then`. The steps still run one at a time, in order, but every item is
 * pulled while the chain is built, before the first step has settled.
 * Disqualified: a source that the steps extend is missed, an endless source
 * never finishes building its chain, and a failing step leaves every item
 * already pulled and every closure already made. The parity test proves the
 * eager pull.
 */
export async function forEachInSequencePromiseChain<T>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<unknown>,
): Promise<void> {
  let chain: Promise<unknown> = Promise.resolve();
  let index = 0;
  if (isAsyncIterable(items)) {
    for await (const item of items) {
      const itemIndex = index;
      // eslint-disable-next-line @typescript-eslint/return-await, unicorn/prefer-await -- the rejected idiom under comparison
      chain = chain.then(async () => step(item, itemIndex));
      index++;
    }
  } else {
    for (const item of items) {
      const itemIndex = index;
      // eslint-disable-next-line @typescript-eslint/return-await, unicorn/prefer-await -- the rejected idiom under comparison
      chain = chain.then(async () => step(item, itemIndex));
      index++;
    }
  }
  await chain;
}

/**
 * Drain `inSequence` and drop each result: the form that reuses the generator
 * rather than sharing a loop. Correct. Rejected for its cost: every item goes
 * through the async generator protocol, a promise for each `next()` and the
 * ticks to resume the generator and to settle that promise, on top of the
 * step's own.
 */
export async function forEachInSequenceViaGenerator<T>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<unknown>,
): Promise<void> {
  // eslint-disable-next-line @typescript-eslint/naming-convention, @typescript-eslint/no-unused-vars -- draining the generator discards each result, which is the point; TypeScript's noUnusedLocals passes the unread binding only with its leading underscore
  for await (const _result of inSequence(items, step)) {
    // Each result is discarded.
  }
}
