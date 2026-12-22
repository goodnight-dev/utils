import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isArrayOf } from './is-array-of';
import { ANY_NUMBER, isString } from './predicate.fixtures';

function isStringOrUndefined(item: unknown): item is string | undefined {
  return item === undefined || typeof item === 'string';
}

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a symbol cannot be converted to a string implicitly.
describe('isArrayOf', () => {
  it('returns `true` for an array whose every element passes', () => {
    const values: readonly unknown[] = [[], ['a'], ['a', 'b', 'c']];
    for (const [index, value] of values.entries()) {
      expect(isArrayOf(value, isString), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` when any element fails', () => {
    const values: readonly unknown[] = [
      [ANY_NUMBER],
      ['a', ANY_NUMBER],
      ['a', 'b', undefined],
    ];
    for (const [index, value] of values.entries()) {
      expect(isArrayOf(value, isString), `value #${String(index)}`).toBe(false);
    }
  });

  it('checks a hole as `undefined`', () => {
    // eslint-disable-next-line no-sparse-arrays -- the hole is the case under test
    const sparse: unknown = [, 'a'];
    expect(isArrayOf(sparse, isString)).toBe(false);
    expect(isArrayOf(sparse, isStringOrUndefined)).toBe(true);
  });

  it('returns `false` for a value that is not an array', () => {
    const values: readonly unknown[] = [
      { 0: 'a', length: 1 },
      'ab',
      new Set(['a']),
      new Uint8Array(1),
      Symbol('id'),
      ANY_NUMBER,
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
    ];
    for (const [index, value] of values.entries()) {
      expect(isArrayOf(value, isString), `value #${String(index)}`).toBe(false);
    }
  });

  it('checks the elements in order and stops at the first that fails', () => {
    const checked: unknown[] = [];
    const isCheckedString = (item: unknown): item is string => {
      checked.push(item);
      return typeof item === 'string';
    };
    expect(isArrayOf(['a', ANY_NUMBER, 'c'], isCheckedString)).toBe(false);
    expect(checked).toStrictEqual(['a', ANY_NUMBER]);
  });

  it('narrows the value to a read-only array of the guard’s type', () => {
    const value: unknown = ['a', 'b'];
    assert(isArrayOf(value, isString));
    expectTypeOf(value).toEqualTypeOf<readonly string[]>();
    expect(value.join('')).toBe('ab');
  });
});
