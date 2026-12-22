import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isKeyOf } from './is-key-of';

const LIMITS = { daily: 10, weekly: 50 };

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a symbol cannot be converted to a string implicitly.
describe('isKeyOf', () => {
  it('returns `true` for the name of one of the object’s own properties', () => {
    const values: readonly unknown[] = ['daily', 'weekly'];
    for (const [index, value] of values.entries()) {
      expect(isKeyOf(value, LIMITS), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` for a name the object only inherits', () => {
    const values: readonly unknown[] = [
      'toString',
      'constructor',
      'hasOwnProperty',
      '__proto__',
    ];
    for (const [index, value] of values.entries()) {
      expect(isKeyOf(value, LIMITS), `value #${String(index)}`).toBe(false);
    }
  });

  it('returns `false` for a name the object lacks and for a value that is not a string', () => {
    const values: readonly unknown[] = [
      'monthly',
      '',
      1,
      Symbol('daily'),
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
      {},
    ];
    for (const [index, value] of values.entries()) {
      expect(isKeyOf(value, LIMITS), `value #${String(index)}`).toBe(false);
    }
  });

  it('accepts an own key that is not enumerable, and a numeric key as its string', () => {
    const object = Object.defineProperty({ 1: 'one' }, 'hidden', {
      enumerable: false,
      value: 'hidden',
    });
    const hidden: unknown = 'hidden';
    const numeric: unknown = '1';
    expect(isKeyOf(hidden, object)).toBe(true);
    expect(isKeyOf(numeric, object)).toBe(true);
  });

  it('narrows the value to the object’s keys, so it can index the object', () => {
    const value: unknown = 'daily';
    assert(isKeyOf(value, LIMITS));
    expectTypeOf(value).toEqualTypeOf<'daily' | 'weekly'>();
    expect(LIMITS[value]).toBe(LIMITS.daily);
  });

  it('narrows a numeric key to its string', () => {
    const numbered = { 1: 'one', two: 'two' };
    const value: unknown = '1';
    assert(isKeyOf(value, numbered));
    expectTypeOf(value).toEqualTypeOf<'1' | 'two'>();
    expect(numbered[value]).toBe('one');
  });
});
