/**
 * Test whether a value is one of a list of allowed values, compared as
 * `Array.prototype.includes` compares them (SameValueZero): `NaN` matches
 * `NaN`, and `0` matches `-0`. Unlike `includes` on a read-only array of
 * literals, it takes any value, with no cast at the call site, and narrows it.
 *
 * @param value - The value to test.
 * @param allowed - The allowed values. Given as a literal, its elements keep
 * their literal types, so `['fast', 'safe']` allows `'fast' | 'safe'`.
 * @returns `true` when `value` is one of `allowed`; `false` otherwise. As a
 * type guard, a `true` result narrows `value` to the type of `allowed`'s
 * elements.
 *
 * @typeParam T - The type of `allowed`: given a literal, a read-only tuple of
 * its elements' literal types.
 *
 * @example
 * ```ts
 * const MODES = ['fast', 'safe'] as const;
 *
 * isOneOf('fast', MODES) // => true, and narrows to 'fast' | 'safe'
 * isOneOf('slow', MODES) // => false
 * isOneOf(NaN, [NaN]) // => true: compared as includes compares
 * isOneOf(-0, [0]) // => true
 * ```
 */
export function isOneOf<const T extends readonly unknown[]>(
  value: unknown,
  allowed: T,
): value is T[number] {
  const items: readonly unknown[] = allowed;
  return items.includes(value);
}
