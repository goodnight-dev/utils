/**
 * Test whether a value is a string that names one of an object's own
 * properties. Inherited names do not count: `'toString'` and `'constructor'`
 * are not keys of `{}`, though the `in` operator says they are.
 *
 * @param value - The value to test.
 * @param object - The object whose own keys are allowed.
 * @returns `true` when `value` is a string that names an own property of
 * `object`, as `Object.hasOwn` reports one; `false` otherwise, symbols
 * included. As a type guard, a `true` result
 * narrows `value` to the object's keys as strings, a numeric key such as `1`
 * as `'1'`, so it can index the object without a cast.
 *
 * @typeParam T - The type of `object`, whose keys a `true` result narrows
 * `value` to.
 *
 * @example
 * ```ts
 * const LIMITS = { daily: 10, weekly: 50 };
 *
 * isKeyOf('daily', LIMITS) // => true, and narrows to 'daily' | 'weekly'
 * isKeyOf('monthly', LIMITS) // => false
 * isKeyOf('toString', LIMITS) // => false: inherited, not its own
 * isKeyOf(Symbol('daily'), LIMITS) // => false: only a string passes
 * ```
 */
export function isKeyOf<T extends object>(
  value: unknown,
  object: T,
): value is `${Extract<keyof T, number | string>}` {
  return (
    typeof value === 'string' &&
    // `hasOwnProperty.call` answers as `Object.hasOwn` does here, an object and
    // a string, and ran about 1.26 times as fast: see Benchmarks in
    // is-key-of.md.
    // eslint-disable-next-line prefer-object-has-own -- `Object.prototype.hasOwnProperty.call` ran about 1.26 times as fast as `Object.hasOwn`; see is-key-of.bench.ts
    Object.prototype.hasOwnProperty.call(object, value)
  );
}
