import { describe, expect, expectTypeOf, it } from 'vitest';

import { isDefined } from './is-defined';
import { ANY_NUMBER } from './predicate.fixtures';

describe('isDefined', () => {
  it('returns `true` for defined values', () => {
    expect(isDefined('hello')).toBe(true);
    expect(isDefined(ANY_NUMBER)).toBe(true);
    expect(isDefined({})).toBe(true);
    expect(isDefined([])).toBe(true);
    expect(isDefined((): undefined => undefined)).toBe(true);
    expect(isDefined(Symbol('id'))).toBe(true);
  });

  it('returns `true` for falsy values that are still defined', () => {
    expect(isDefined(0)).toBe(true);
    expect(isDefined(-0)).toBe(true);
    expect(isDefined(NaN)).toBe(true);
    expect(isDefined(0n)).toBe(true);
    expect(isDefined('')).toBe(true);
    expect(isDefined(false)).toBe(true);
  });

  it('returns `false` for `undefined` and `null`', () => {
    expect(isDefined(undefined)).toBe(false);
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    expect(isDefined(null)).toBe(false);
  });

  it('narrows the value to NonNullable<T> when it returns true', () => {
    // eslint-disable-next-line unicorn/no-null -- null is part of the type under test
    const value = 'hello' as null | string | undefined;
    if (isDefined(value)) {
      expectTypeOf(value).toEqualTypeOf<string>();
    }
  });

  it('narrows an array of optional values when used as a filter', () => {
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    const values: (null | number | undefined)[] = [0, undefined, 1, null];
    const defined = values.filter(isDefined);
    expect(defined).toStrictEqual([0, 1]);
    expectTypeOf(defined).toEqualTypeOf<number[]>();
  });
});
