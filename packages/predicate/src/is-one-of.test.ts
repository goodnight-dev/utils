import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isOneOf } from './is-one-of';
import { ANY_NUMBER } from './predicate.fixtures';

const MODES = ['fast', 'safe'] as const;

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a symbol cannot be converted to a string implicitly.
describe('isOneOf', () => {
  it('returns `true` for an allowed value', () => {
    const values: readonly unknown[] = ['fast', 'safe'];
    for (const [index, value] of values.entries()) {
      expect(isOneOf(value, MODES), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` for a value that is not allowed', () => {
    const values: readonly unknown[] = [
      'slow',
      '',
      'FAST',
      ANY_NUMBER,
      ['fast'],
      Symbol('fast'),
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
    ];
    for (const [index, value] of values.entries()) {
      expect(isOneOf(value, MODES), `value #${String(index)}`).toBe(false);
    }
  });

  it('compares as `includes` does: `NaN` matches `NaN`, and `-0` matches `0`', () => {
    const notANumber: unknown = NaN;
    const negativeZero: unknown = -0;
    expect(isOneOf(notANumber, [NaN])).toBe(true);
    expect(isOneOf(negativeZero, [0])).toBe(true);
  });

  it('returns `false` for any value against an empty list', () => {
    const value: unknown = 'fast';
    expect(isOneOf(value, [])).toBe(false);
  });

  it('narrows the value to the type of the allowed values', () => {
    const value: unknown = 'fast';
    assert(isOneOf(value, MODES));
    expectTypeOf(value).toEqualTypeOf<'fast' | 'safe'>();
  });

  it('keeps the literal types of a list written in the call', () => {
    const value: unknown = 'safe';
    assert(isOneOf(value, ['fast', 'safe']));
    expectTypeOf(value).toEqualTypeOf<'fast' | 'safe'>();
  });
});
