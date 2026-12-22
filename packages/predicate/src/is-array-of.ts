/**
 * Test whether a value is an array whose every element passes a type guard.
 * Every index is checked, holes included: a hole in a sparse array reads as
 * `undefined`, so `[, 'a']` is not an array of strings, where a check built on
 * `every` would skip the hole and say it is.
 *
 * @param value - The value to test.
 * @param isItem - The type guard each element must pass.
 * @returns `true` when `value` is an array and `isItem` returns `true` for the
 * element at every index; `false` otherwise. As a type guard, a `true` result
 * narrows `value` to a read-only array of the guard's type, so its elements can
 * be read without a cast.
 *
 * @typeParam T - The type the guard checks each element for.
 *
 * @example
 * ```ts
 * const isString = (item: unknown): item is string => typeof item === 'string';
 *
 * isArrayOf(['a', 'b'], isString) // => true
 * isArrayOf([], isString) // => true
 * isArrayOf(['a', 1], isString) // => false
 * isArrayOf([, 'a'], isString) // => false: the hole reads as undefined
 * isArrayOf('ab', isString) // => false: not an array
 * ```
 */
export function isArrayOf<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is readonly T[] {
  if (!Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = value;
  // `findIndex` visits a hole, as `undefined`, where `every` and `some` skip
  // it. It ran about 5% faster than a `for...of` loop: see Benchmarks in
  // is-array-of.md.
  // eslint-disable-next-line unicorn/prefer-array-some -- `some` skips a hole, which `findIndex` visits as `undefined`
  return items.findIndex((item) => !isItem(item)) === -1;
}
