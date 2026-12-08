import { describe, expect, it } from 'vitest';

import { capitalize } from './capitalize';
import { HIGH_SURROGATE_START } from './code-points';

describe('capitalize', () => {
  it('capitalizes the first letter and lowercases the rest', () => {
    expect(capitalize('hELLO')).toBe('Hello');
  });

  it('capitalizes a lowercase word', () => {
    expect(capitalize('world')).toBe('World');
  });

  it('handles a single character', () => {
    expect(capitalize('a')).toBe('A');
  });

  it('returns an empty string unchanged', () => {
    expect(capitalize('')).toBe('');
  });

  it('cases non-ASCII letters in the Basic Multilingual Plane', () => {
    expect(capitalize('éCOLE')).toBe('École');
    expect(capitalize('жУРНАЛ')).toBe('Журнал');
  });

  it('capitalizes a first letter outside the Basic Multilingual Plane', () => {
    // Deseret: lowercase U+1043C DEE -> uppercase U+10414, the rest lowercased
    expect(capitalize('𐐼𐐯𐑅𐐨𐑉𐐯𐐻')).toBe('𐐔𐐯𐑅𐐨𐑉𐐯𐐻');
    // Osage U+104D8 -> U+104B0 and Adlam U+1E922 -> U+1E900
    expect(capitalize('𐓘𐓘')).toBe('𐒰𐓘');
    expect(capitalize('𞤢𞤣')).toBe('𞤀𞤣');
  });

  it('lowercases letters outside the Basic Multilingual Plane after the first', () => {
    // Deseret, all uppercase
    expect(capitalize('𐐔𐐇𐐝𐐀𐐡𐐇𐐓')).toBe('𐐔𐐯𐑅𐐨𐑉𐐯𐐻');
  });

  it('keeps an uncased astral first character whole', () => {
    expect(capitalize('😀HELLO')).toBe('😀hello');
  });

  it('treats a lone surrogate as a one-unit character', () => {
    const highSurrogate = String.fromCodePoint(HIGH_SURROGATE_START);
    expect(capitalize(highSurrogate)).toBe(highSurrogate);
    // an unpaired high surrogate must not swallow the letter after it
    expect(capitalize(`${highSurrogate}AB`)).toBe(`${highSurrogate}ab`);
  });
});
