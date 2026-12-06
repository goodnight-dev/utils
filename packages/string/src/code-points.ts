// The code points and UTF-16 facts the string package's scanners compare
// against, named so a range check reads as the characters it bounds rather than
// as numbers to look up. Each name is the character's Unicode name in constant
// case.
//
// Repo-only, like `delimited-case.ts`: never re-exported from the barrel. tsdown
// inlines every import from this module, so the shipped scanners compare
// against literals, and `pnpm bench` inlines them the same way
// (scripts/bench-resolve-hook.mjs). Keep it to `export const` numbers. See
// docs/adr/0004-named-constants.md.

/** U+0030 DIGIT ZERO. */
export const DIGIT_ZERO = 0x30;

/** U+0039 DIGIT NINE. */
export const DIGIT_NINE = 0x39;

/** U+0041 LATIN CAPITAL LETTER A. */
export const LATIN_CAPITAL_LETTER_A = 0x41;

/** U+005A LATIN CAPITAL LETTER Z. */
export const LATIN_CAPITAL_LETTER_Z = 0x5a;

/** U+0061 LATIN SMALL LETTER A. */
export const LATIN_SMALL_LETTER_A = 0x61;

/** U+007A LATIN SMALL LETTER Z. */
export const LATIN_SMALL_LETTER_Z = 0x7a;

/**
 * The distance from an ASCII capital letter to its small form. Adding it to a
 * capital lowercases the letter without a call to `toLowerCase`. Written as the
 * difference it is, so it needs the annotation `isolatedDeclarations` asks of
 * any value computed from others.
 */
export const ASCII_CASE_OFFSET: number =
  LATIN_SMALL_LETTER_A - LATIN_CAPITAL_LETTER_A;

/** The last ASCII code point, U+007F. */
export const MAX_ASCII_CODE_POINT = 0x7f;

/**
 * The last code point of the Basic Multilingual Plane, U+FFFF. A code point
 * above it takes two UTF-16 code units, a surrogate pair.
 */
export const MAX_BMP_CODE_POINT = 0xffff;

/** The UTF-16 code units in a surrogate pair. */
export const SURROGATE_PAIR_LENGTH = 2;

/** The first high (leading) surrogate, U+D800. */
export const HIGH_SURROGATE_START = 0xd800;

/** The first low (trailing) surrogate, U+DC00. */
export const LOW_SURROGATE_START = 0xdc00;

/**
 * The bits that tell a high surrogate from a low one. Masked with it, every
 * high surrogate is `HIGH_SURROGATE_START` and every low one is
 * `LOW_SURROGATE_START`.
 */
export const SURROGATE_MASK = 0xfc00;

// The whitespace `tokenize` splits on: exactly the code points `\s` matches,
// ECMAScript's WhiteSpace and LineTerminator sets. The two control characters
// go by their formal Unicode aliases.

/**
 * U+0009 CHARACTER TABULATION, the tab. The first of the five ASCII whitespace
 * controls: tab, line feed, line tabulation, form feed, and carriage return.
 */
export const CHARACTER_TABULATION = 0x09;

/** U+000D CARRIAGE RETURN, the last of the five ASCII whitespace controls. */
export const CARRIAGE_RETURN = 0x0d;

/** U+0020 SPACE. */
export const SPACE = 0x20;

/** U+00A0 NO-BREAK SPACE, the first whitespace code point above ASCII. */
export const NO_BREAK_SPACE = 0xa0;

/** U+1680 OGHAM SPACE MARK. */
export const OGHAM_SPACE_MARK = 0x1680;

/** U+2000 EN QUAD, the first of the eleven typographic spaces. */
export const EN_QUAD = 0x2000;

/** U+200A HAIR SPACE, the last of the eleven typographic spaces. */
export const HAIR_SPACE = 0x200a;

/** U+2028 LINE SEPARATOR. */
export const LINE_SEPARATOR = 0x2028;

/** U+2029 PARAGRAPH SEPARATOR. */
export const PARAGRAPH_SEPARATOR = 0x2029;

/** U+202F NARROW NO-BREAK SPACE. */
export const NARROW_NO_BREAK_SPACE = 0x202f;

/** U+205F MEDIUM MATHEMATICAL SPACE. */
export const MEDIUM_MATHEMATICAL_SPACE = 0x205f;

/** U+3000 IDEOGRAPHIC SPACE. */
export const IDEOGRAPHIC_SPACE = 0x3000;

/** U+FEFF ZERO WIDTH NO-BREAK SPACE, the byte order mark. */
export const ZERO_WIDTH_NO_BREAK_SPACE = 0xfeff;
