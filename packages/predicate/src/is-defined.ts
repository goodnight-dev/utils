/**
 * Test whether a value is defined — neither `undefined` nor `null`. Every other
 * value passes, including the falsy ones (`0`, `-0`, `NaN`, `0n`, `''`,
 * `false`), which is what separates it from a truthiness check like
 * `filter(Boolean)`.
 *
 * @param value - The value to test.
 * @returns `true` when the value is neither `undefined` nor `null`; `false`
 * otherwise. As a type guard, a `true` result narrows `value` to
 * `NonNullable<T>`, so `array.filter(isDefined)` turns a `(T | undefined)[]`
 * into a `T[]`.
 *
 * @typeParam T - The type of the value, which a `true` result rids of
 * `undefined` and `null`.
 *
 * @example
 * ```ts
 * isDefined(0) // => true
 * isDefined('') // => true
 * isDefined(false) // => true
 * isDefined(null) // => false
 * isDefined(undefined) // => false
 *
 * [1, undefined, 2, null, 3].filter(isDefined) // => [1, 2, 3], typed number[]
 * ```
 */
export function isDefined<T>(value: T): value is NonNullable<T> {
  // Two strict comparisons, not `value != null`. Loose equality also matches
  // `document.all`, an object the language makes `== null` for legacy reasons;
  // its type is non-nullable, so a guard that rejected it would contradict the
  // narrowing it promises. Strict comparisons test exactly the two values
  // `NonNullable<T>` removes, and nothing else.
  return value !== undefined && value !== null;
}
