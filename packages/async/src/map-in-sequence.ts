import { runInSequence } from './run-in-sequence';

/**
 * Call `step` on each item in turn and collect what each call resolves to, in
 * order. Each call starts only after the one before it has settled, so the
 * steps never overlap: the collecting form of `inSequence`, for when the
 * results are wanted together. Steps that may overlap belong in `Promise.all`
 * instead.
 *
 * Items are pulled one at a time, each after the step before it settles, so a
 * source that the steps themselves extend, such as a work queue, is seen whole.
 *
 * @param items - The items to step through: an async iterable, iterated with
 * `for await`, or a synchronous one (an array, a `Set`, a generator), iterated
 * with `for...of`. Synchronous items reach `step` as they are, promises
 * included. Anything else, `null` and `undefined` among it, is outside the
 * type: the returned promise rejects with a `TypeError`.
 * @param step - Called with each item and its zero-based index, returning a
 * promise of that item's result.
 * @returns A promise of the results, one per item, in the order of the items.
 * If a step rejects (or throws), no later item is pulled, the source is closed
 * through its `return` method, and the promise rejects with that error. An
 * error the source itself throws rejects it too.
 *
 * @typeParam T - The type of the items.
 * @typeParam R - The type each step's promise resolves to.
 *
 * @example
 * ```ts
 * const sizes = await mapInSequence(['a.txt', 'b.txt'], async (path) => {
 *   const { size } = await stat(path);
 *   return size;
 * }); // => [120, 4096], one `stat` at a time
 *
 * // The index comes second:
 * await mapInSequence(['x', 'y'], async (item, index) => {
 *   return `${item}${String(index)}`;
 * }); // => ['x0', 'y1']
 * ```
 */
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
