import { describe, expect, it } from 'vitest';

import { tokenize } from './tokenize';

describe('tokenize', () => {
  describe('whitespace (default)', () => {
    it('splits on single spaces', () => {
      expect(tokenize('hello world')).toStrictEqual(['hello', 'world']);
    });

    it('collapses whitespace runs and ignores leading/trailing', () => {
      expect(tokenize('  leading and   trailing  ')).toStrictEqual([
        'leading',
        'and',
        'trailing',
      ]);
    });

    it('treats tabs, newlines, and carriage returns as whitespace', () => {
      expect(tokenize('a\tb\nc\r\nd')).toStrictEqual(['a', 'b', 'c', 'd']);
    });

    it('returns an empty array for an empty string', () => {
      expect(tokenize('')).toStrictEqual([]);
    });

    it('returns an empty array for whitespace-only input', () => {
      expect(tokenize('   \t\n  ')).toStrictEqual([]);
    });

    it('handles a single token', () => {
      expect(tokenize('single')).toStrictEqual(['single']);
    });

    it('recognizes Unicode whitespace (NBSP, em space, ideographic space)', () => {
      // An NBSP (U+00A0), an em space (U+2003), and an ideographic space
      // (U+3000) between the letters, escaped so they show in the source.
      expect(tokenize('a\u{A0}b\u{2003}c\u{3000}d')).toStrictEqual([
        'a',
        'b',
        'c',
        'd',
      ]);
    });

    it('keeps punctuation attached to tokens', () => {
      expect(tokenize('punctuation, stays. here!')).toStrictEqual([
        'punctuation,',
        'stays.',
        'here!',
      ]);
    });

    it('does not split a surrogate pair inside a token', () => {
      expect(tokenize('emoji 😀 here')).toStrictEqual(['emoji', '😀', 'here']);
    });
  });

  describe('string separator', () => {
    it('splits on a literal separator', () => {
      expect(tokenize('a,b,c', { separator: ',' })).toStrictEqual([
        'a',
        'b',
        'c',
      ]);
    });

    it('drops empty tokens from leading, trailing, and repeated separators', () => {
      expect(tokenize('/usr/local/bin/', { separator: '/' })).toStrictEqual([
        'usr',
        'local',
        'bin',
      ]);
      expect(tokenize('a,,b', { separator: ',' })).toStrictEqual(['a', 'b']);
    });

    it('matches the separator literally, not as a regular expression', () => {
      expect(tokenize('a.b.c', { separator: '.' })).toStrictEqual([
        'a',
        'b',
        'c',
      ]);
      expect(tokenize('1+2+3', { separator: '+' })).toStrictEqual([
        '1',
        '2',
        '3',
      ]);
    });

    it('splits on a multi-character separator', () => {
      expect(tokenize('a::b::c', { separator: '::' })).toStrictEqual([
        'a',
        'b',
        'c',
      ]);
    });

    it('returns an empty array for an empty string', () => {
      expect(tokenize('', { separator: ',' })).toStrictEqual([]);
    });

    it('returns the whole string when the separator is absent', () => {
      expect(tokenize('abc', { separator: ',' })).toStrictEqual(['abc']);
    });
  });

  describe('empty separator', () => {
    it('splits into code points', () => {
      expect(tokenize('abc', { separator: '' })).toStrictEqual(['a', 'b', 'c']);
    });

    it('does not split a surrogate pair', () => {
      expect(tokenize('a😀b', { separator: '' })).toStrictEqual([
        'a',
        '😀',
        'b',
      ]);
    });

    it('returns an empty array for an empty string', () => {
      expect(tokenize('', { separator: '' })).toStrictEqual([]);
    });
  });

  it('ignores an options object with no separator', () => {
    expect(tokenize('hello world', {})).toStrictEqual(['hello', 'world']);
  });
});
