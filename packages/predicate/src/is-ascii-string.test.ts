import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { MAX_ASCII_CODE_POINT } from './code-points';
import type { AsciiString } from './is-ascii-string';
import { isAsciiString } from './is-ascii-string';
import { ANY_NUMBER, widen } from './predicate.fixtures';

describe('isAsciiString', () => {
  it('returns true for ASCII strings', () => {
    expect(isAsciiString('hello world')).toBe(true);
    expect(isAsciiString('Foo_Bar-123!')).toBe(true);
  });

  it('returns true for an empty string', () => {
    expect(isAsciiString('')).toBe(true);
  });

  it('treats U+007F as the upper ASCII bound', () => {
    expect(isAsciiString(String.fromCodePoint(MAX_ASCII_CODE_POINT))).toBe(
      true,
    ); // DEL, top of ASCII
    expect(isAsciiString(String.fromCodePoint(MAX_ASCII_CODE_POINT + 1))).toBe(
      false,
    ); // first non-ASCII
  });

  it('returns false when any character is non-ASCII', () => {
    expect(isAsciiString('héllo')).toBe(false);
    expect(isAsciiString('café')).toBe(false);
    expect(isAsciiString('日本語')).toBe(false);
    expect(isAsciiString('a→b')).toBe(false);
  });

  it('returns false for astral-plane characters (surrogate pairs)', () => {
    expect(isAsciiString('foo😀')).toBe(false);
    expect(isAsciiString('😀')).toBe(false);
  });

  it('returns false for non-string values', () => {
    const values: readonly unknown[] = [
      ANY_NUMBER,
      0n,
      true,
      Symbol('id'),
      {},
      ['abc'],
      (): undefined => undefined,
    ];
    // Labeled by index: a symbol cannot be converted to a string implicitly.
    for (const [index, value] of values.entries()) {
      expect(isAsciiString(value), `value #${String(index)}`).toBe(false);
    }
  });

  it('returns false for null and undefined rather than testing their string forms', () => {
    // `RegExp#test` converts its argument to a string, so a check without the
    // `typeof` guard would test `'null'` and `'undefined'` and pass.
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    expect(isAsciiString(null)).toBe(false);
    expect(isAsciiString(undefined)).toBe(false);
  });

  it('returns false for a String wrapper object', () => {
    // eslint-disable-next-line no-new-wrappers, unicorn/new-for-builtins -- the wrapper object is the case under test
    expect(isAsciiString(new String('abc'))).toBe(false);
  });

  it('narrows an unknown value to AsciiString when it returns true', () => {
    const value: unknown = 'hello';
    assert(isAsciiString(value));
    expectTypeOf(value).toEqualTypeOf<AsciiString>();
  });

  it('keeps string in the type when it returns false', () => {
    // A non-ASCII string is still a string, so the false branch must not
    // remove `string`. This is what the brand buys over `value is string`.
    const value = widen<number | string>('café');
    assert(!isAsciiString(value));
    expectTypeOf(value).toEqualTypeOf<number | string>();
  });

  it('produces a branded string that is usable wherever a string is', () => {
    expectTypeOf<AsciiString>().toExtend<string>();
    expectTypeOf<string>().not.toExtend<AsciiString>();
  });

  it('narrows an array of mixed values when used as a filter', () => {
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    const values: unknown[] = ['abc', 'café', ANY_NUMBER, '', null];
    const ascii = values.filter(isAsciiString);
    expect(ascii).toStrictEqual(['abc', '']);
    expectTypeOf(ascii).toEqualTypeOf<AsciiString[]>();
  });
});
