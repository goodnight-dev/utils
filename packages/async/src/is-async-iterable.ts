// Shared by `inSequence` and the `runInSequence` engine, which both pick their
// loop by the kind of iterable they are given. Repo-only: never re-exported
// from the barrel, so it is not part of the package's public surface.
// `@goodnight-dev/predicate` exports `isAsyncIterable` for a value of any type;
// this one takes the package's own union, which rules out `null` and
// `undefined`, and the package depends on no other (see is-async-iterable.md in
// the predicate package).

/**
 * The one shape every input shares: an object (or a string, whose `String`
 * wrapper qualifies) that may carry either iterator method. Reading the
 * methods through it needs no type assertion, and a string or another
 * primitive reads as `undefined` where the `in` operator would throw.
 */
interface IteratorMethods {
  readonly [Symbol.asyncIterator]?: unknown;
  readonly [Symbol.iterator]?: unknown;
}

/**
 * Tell an async iterable from a synchronous one, the way `for await` does: a
 * `Symbol.asyncIterator` method wins, and anything without one is iterated
 * synchronously.
 *
 * @param items - The iterable a sequence function was given.
 * @returns `true` when `items` has a `Symbol.asyncIterator` method. As a type
 * guard, `true` narrows `items` to its async member and `false` to its
 * synchronous one.
 *
 * @example
 * ```ts
 * isAsyncIterable(['a', 'b']) // => false: iterated with `for...of`
 * isAsyncIterable((async function* () {})()) // => true: with `for await`
 * ```
 */
export function isAsyncIterable(
  items: IteratorMethods,
): items is AsyncIterable<unknown> {
  return typeof items[Symbol.asyncIterator] === 'function';
}
