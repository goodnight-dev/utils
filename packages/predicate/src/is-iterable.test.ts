import { assert, describe, expect, it } from 'vitest';

import { isIterable } from './is-iterable';
import { ANY_NUMBER } from './predicate.fixtures';

describe('isIterable', () => {
  it('returns `true` for iterable values', () => {
    expect(isIterable([0, 1])).toBe(true);
    expect(isIterable('hello')).toBe(true);
    expect(isIterable(new Map())).toBe(true);
    expect(isIterable(new Set())).toBe(true);
    expect(
      isIterable({
        *[Symbol.iterator]() {
          /* no-op */
        },
      }),
    ).toBe(true);
  });

  it('returns `false` for non-iterable values', () => {
    expect(isIterable({})).toBe(false);
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    expect(isIterable(null)).toBe(false);
    expect(isIterable(undefined)).toBe(false);
    expect(isIterable(ANY_NUMBER)).toBe(false);
    expect(isIterable(true)).toBe(false);
  });

  it('narrows the value to Iterable<unknown> when it returns true', () => {
    const items = [0, 1];
    const value: unknown = new Set(items);
    assert(isIterable(value));
    // Compiles only because `value` is narrowed to Iterable<unknown>;
    // spreading an `unknown` would be a type error.
    expect([...value]).toStrictEqual(items);
  });
});
