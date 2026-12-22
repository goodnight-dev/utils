import { isRecord } from './is-record';

/**
 * Test whether a value is a record whose every value passes a type guard: a
 * plain object, as {@link isRecord} defines one, with the value under each of
 * its own enumerable string keys passing `isValue`. The values are the ones
 * `Object.values` lists, so the value under a symbol key, a non-enumerable
 * property, and an inherited one are not checked.
 *
 * @param value - The value to test.
 * @param isValue - The type guard each value must pass.
 * @returns `true` when `value` is a record and `isValue` returns `true` for the
 * value under every own enumerable string key; `false` otherwise. As a type
 * guard, a `true` result narrows `value` to a read-only record of the guard's
 * type, so its values can be read without a cast.
 *
 * @typeParam T - The type the guard checks each value for.
 *
 * @example
 * ```ts
 * const isString = (item: unknown): item is string => typeof item === 'string';
 *
 * isRecordOf({ a: 'x', b: 'y' }, isString) // => true
 * isRecordOf({}, isString) // => true
 * isRecordOf({ a: 'x', b: 1 }, isString) // => false
 * isRecordOf(new Map([['a', 'x']]), isString) // => false: not a plain object
 * isRecordOf(['x'], isString) // => false: an array is not a record
 * ```
 */
export function isRecordOf<T>(
  value: unknown,
  isValue: (item: unknown) => item is T,
): value is Readonly<Record<string, T>> {
  // `every` over the array `Object.values` builds, which has no holes to skip.
  // It ran about 4% faster than a `for...of` loop over the same array, and
  // reading under each key from `Object.keys` about 26 times slower: see
  // Benchmarks in is-record-of.md.
  return isRecord(value) && Object.values(value).every((item) => isValue(item));
}
