import { runInSequence } from './run-in-sequence';

/**
 * Call `step` on each item in turn for its effect, discarding what each call
 * resolves to. Each call starts only after the one before it has settled, so
 * the steps never overlap: the form for steps that must not run at once, such
 * as migrations, rows that later rows refer to, statements in one transaction,
 * and requests under a rate limit. Steps that may overlap belong in
 * `Promise.all` instead.
 *
 * Items are pulled one at a time, each after the step before it settles, so a
 * source that the steps themselves extend, such as a work queue, is seen whole.
 * Nothing is kept per item, so a long or endless async source runs in constant
 * memory.
 *
 * @param items - The items to step through: an async iterable, iterated with
 * `for await`, or a synchronous one (an array, a `Set`, a generator), iterated
 * with `for...of`. Synchronous items reach `step` as they are, promises
 * included. Anything else, `null` and `undefined` among it, is outside the
 * type: the returned promise rejects with a `TypeError`.
 * @param step - Called with each item and its zero-based index. Whatever its
 * promise resolves to is ignored.
 * @returns A promise that resolves once every step has settled. If a step
 * rejects (or throws), no later item is pulled, the source is closed through
 * its `return` method, and the promise rejects with that error. An error the
 * source itself throws rejects it too.
 *
 * @typeParam T - The type of the items.
 *
 * @example
 * ```ts
 * // Apply migrations one at a time; the first failure stops the rest.
 * await forEachInSequence(migrations, async (migration) => {
 *   await database.execute(migration.sql);
 * });
 *
 * // The index comes second:
 * await forEachInSequence(['a', 'b'], async (item, index) => {
 *   await log(`${String(index)}: ${item}`);
 * });
 * ```
 */
export async function forEachInSequence<T>(
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<unknown>,
): Promise<void> {
  await runInSequence(items, step);
}
