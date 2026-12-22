import { assert, describe, expect, it } from 'vitest';

import { isRecord } from './is-record';
import { ANY_NUMBER } from './predicate.fixtures';

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since a null-prototype object has no `toString`.
describe('isRecord', () => {
  it('returns `true` for record values', () => {
    const values: readonly unknown[] = [
      { a: 1, b: 2 },
      {},
      { key: undefined },
      Object.create(null),
    ];
    for (const [index, value] of values.entries()) {
      expect(isRecord(value), `value #${String(index)}`).toBe(true);
    }
  });

  it('returns `false` for non-record values', () => {
    const values: readonly unknown[] = [
      new (class Example {
        value = 1;
      })(),
      new Map(),
      new Set(),
      new Date(),
      [],
      (): undefined => undefined,
      'hello',
      ANY_NUMBER,
      true,
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
    ];
    for (const [index, value] of values.entries()) {
      expect(isRecord(value), `value #${String(index)}`).toBe(false);
    }
  });

  it('narrows the value to Record<string, unknown> when it returns true', () => {
    const value: unknown = { a: 1, b: 2 };
    assert(isRecord(value));
    // Compiles only because `value` is narrowed to Record<string, unknown>;
    // accessing a property on an `unknown` would be a type error.
    expect(value['a']).toBe(1);
  });
});
