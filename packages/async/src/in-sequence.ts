import { isAsyncIterable } from './is-async-iterable';

/**
 * Call `step` on each item in turn and yield what each call resolves to. Each
 * call starts only after the one before it has settled and its result has been
 * taken, so the steps never overlap; loop over the generator with `for await`
 * where the order of the work is the point (migrations, rows that later rows
 * refer to, requests under a rate limit). Steps that may overlap belong in
 * `Promise.all` instead.
 *
 * Items are pulled lazily: nothing is read from `items` until the first result
 * is requested, and each later item only when the next result is. A source that
 * the steps themselves extend, such as a work queue, is therefore seen whole.
 * Leaving the `for await` loop early (`break`, `return`, or a throw) stops the
 * source as well: its `return` method runs, so a generator's `finally` blocks
 * run and no further item is pulled.
 *
 * @param items - The items to step through: an async iterable, iterated with
 * `for await`, or a synchronous one (an array, a `Set`, a generator), iterated
 * with `for...of`. Synchronous items reach `step` as they are, promises
 * included. Anything else, `null` and `undefined` among it, is outside the
 * type: the first `next()` rejects with a `TypeError`.
 * @param step - Called with each item and its zero-based index, returning a
 * promise of that item's result.
 * @returns An async generator that yields each step's result, in order. If a
 * step rejects (or throws), the `next()` waiting for it rejects with the same
 * error, the source is closed, and the generator is done. An error the source
 * itself throws rejects that `next()` too.
 *
 * @yields {R} Each step's result, in the order of the items, once its step
 * has settled.
 *
 * @typeParam T - The type of the items.
 * @typeParam R - The type each step's promise resolves to.
 *
 * @example
 * ```ts
 * const urls = ['/a', '/b', '/c'];
 * const responses = inSequence(urls, async (url) => fetch(url));
 * for await (const response of responses) {
 *   if (!response.ok) break; // the remaining URLs are never fetched
 *   console.log(response.status);
 * }
 *
 * // The index comes second:
 * const lines = inSequence(['a', 'b'], async (item, index) => {
 *   return `${String(index)}: ${item}`;
 * });
 * for await (const line of lines) {
 *   console.log(line); // '0: a', then '1: b'
 * }
 * ```
 */
export async function* inSequence<T, R>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<R>,
): AsyncGenerator<R, void, undefined> {
  // `yield` in an async generator awaits its operand, so each step settles
  // before its result is yielded, and a rejection throws here, closing the
  // source on its way out. `yield await` would only add a tick per item.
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
