import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isDefined } from './is-defined';
import { ANY_NUMBER, widen } from './predicate.fixtures';

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a symbol cannot be converted to a string implicitly.
describe('isDefined', () => {
  it('returns `true` for defined values', () => {
    const values: readonly unknown[] = [
      'hello',
      ANY_NUMBER,
      {},
      [],
      (): undefined => undefined,
      Symbol('id'),
    ];
    for (const [index, value] of values.entries()) {
      expect(isDefined(value), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `true` for falsy values that are still defined', () => {
    const values: readonly unknown[] = [0, -0, NaN, 0n, '', false];
    for (const [index, value] of values.entries()) {
      expect(isDefined(value), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` for `undefined` and `null`', () => {
    expect(isDefined(undefined)).toBe(false);
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    expect(isDefined(null)).toBe(false);
  });

  it('narrows the value to NonNullable<T> when it returns true', () => {
    // eslint-disable-next-line unicorn/no-null -- null is part of the type under test
    const value = widen<null | string | undefined>('hello');
    assert(isDefined(value));
    expectTypeOf(value).toEqualTypeOf<string>();
  });

  it('narrows an array of optional values when used as a filter', () => {
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    const values: (null | number | undefined)[] = [0, undefined, 1, null];
    const defined = values.filter(isDefined);
    expect(defined).toStrictEqual([0, 1]);
    expectTypeOf(defined).toEqualTypeOf<number[]>();
  });
});
