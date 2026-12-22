// Shared loop behind `mapInSequence` (which collects each step's result) and
// `forEachInSequence` (which discards it). The two differ only in what happens
// to a result, so the loop lives here once, with the package's one
// `no-await-in-loop` override, rather than in two copies with one each.
//
// Repo-only: `runInSequence` is never re-exported from the barrel, so it is not
// part of the package's public surface. Because the package is
// `sideEffects: false`, a bundler pulls it in only with a function that uses
// it, and only once when a consumer imports both. See `map-in-sequence.md`.

import { isAsyncIterable } from './is-async-iterable';

/**
 * Call `step` on each item of `items` in turn, each call starting only after
 * the one before it has settled, and hand each result to `onResult`. Items are
 * pulled one at a time, after the step before them settles, so a source that
 * grows while the loop runs is seen whole.
 *
 * @param items - An async iterable, iterated with `for await`, or a synchronous
 * iterable, iterated with `for...of`. Synchronous items reach `step` as they
 * are, promises included; `for await` would await each one first.
 * @param step - Called with each item and its zero-based index.
 * @param onResult - Called with each step's result before the next item is
 * pulled. Omit it to discard the results.
 * @returns A promise that resolves once every step has settled. If a step
 * rejects (or throws), no later item is pulled, the source is closed through
 * its `return` method, and the promise rejects with that error. An error the
 * source itself throws rejects it too.
 *
 * @typeParam T - The type of the items.
 * @typeParam R - The type each step's promise resolves to.
 *
 * @example
 * ```ts
 * // As mapInSequence uses it, collecting each result:
 * const results: string[] = [];
 * await runInSequence(['a', 'b'], async (item) => item.toUpperCase(), (result) => {
 *   results.push(result);
 * }); // results: ['A', 'B']
 * ```
 */
export async function runInSequence<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
  onResult?: (result: R) => void,
): Promise<void> {
  let index = 0;
  if (isAsyncIterable(items)) {
    // An await inside `for await` does not trip `no-await-in-loop`: the rule
    // treats an async loop as sequential on purpose.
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
