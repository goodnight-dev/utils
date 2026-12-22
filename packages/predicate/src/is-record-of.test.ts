import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isRecordOf } from './is-record-of';
import { ANY_NUMBER, isString } from './predicate.fixtures';

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a null-prototype object has no `toString`.
describe('isRecordOf', () => {
  it('returns `true` for a record whose every value passes', () => {
    const values: readonly unknown[] = [
      {},
      { a: 'x' },
      { a: 'x', b: 'y' },
      Object.setPrototypeOf({ a: 'x' }, null),
    ];
    for (const [index, value] of values.entries()) {
      expect(isRecordOf(value, isString), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` when any value fails', () => {
    const values: readonly unknown[] = [
      { a: ANY_NUMBER },
      { a: 'x', b: ANY_NUMBER },
      { a: 'x', b: undefined },
    ];
    for (const [index, value] of values.entries()) {
      expect(isRecordOf(value, isString), `value #${String(index)}`).toBe(
        false,
      );
    }
  });

  it('returns `false` for a value that is not a record', () => {
    const values: readonly unknown[] = [
      new Map([['a', 'x']]),
      new Date(0),
      Object.setPrototypeOf({ a: 'x' }, {}),
      ['x'],
      'x',
      ANY_NUMBER,
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
    ];
    for (const [index, value] of values.entries()) {
      expect(isRecordOf(value, isString), `value #${String(index)}`).toBe(
        false,
      );
    }
  });

  it('checks only the values under own enumerable string keys', () => {
    const record: Record<string | symbol, unknown> = {
      a: 'x',
      [Symbol('id')]: ANY_NUMBER,
    };
    Object.defineProperty(record, 'hidden', {
      enumerable: false,
      value: ANY_NUMBER,
    });
    const value: unknown = record;
    expect(isRecordOf(value, isString)).toBe(true);
  });

  it('narrows the value to a read-only record of the guard’s type', () => {
    const value: unknown = { a: 'x' };
    assert(isRecordOf(value, isString));
    expectTypeOf(value).toEqualTypeOf<Readonly<Record<string, string>>>();
    expect(value['a']).toBe('x');
  });
});
