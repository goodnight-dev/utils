// A single character class with one `*` between anchors: every prefix has
// exactly one match path, so there is nothing to backtrack into and the match
// is linear in the input length. That makes it ReDoS-safe on adversarial input,
// which is what lets a regex be the chosen implementation here (CONTRIBUTING §1
// — it is the fastest *correct and safe* option; see is-ascii-string.md). No
// `g` flag, so the shared instance is stateless and safe to reuse.
const ASCII_PATTERN = /^\p{ASCII}*$/u;

// The brand's key. Declared but never defined, so it exists only in the type
// system and costs nothing at runtime. It is not exported: outside this module
// the only way to produce an `AsciiString` is to pass `isAsciiString` (or to
// cast).
declare const asciiBrand: unique symbol;

/**
 * A string known to contain only ASCII characters (U+0000–U+007F), as
 * established by {@link isAsciiString}. It is assignable wherever a `string` is
 * expected, but a plain `string` is not assignable to it without passing the
 * check.
 *
 * The brand is type-only: at runtime an `AsciiString` is an ordinary string.
 */
export type AsciiString = string & {
  /** The brand. No value has this key; it exists only in the type system. */
  readonly [asciiBrand]: true;
};

/**
 * Test whether a value is a string made up entirely of ASCII characters — every
 * code point in the range U+0000–U+007F. Unicode-aware via the `u` flag, so an
 * astral-plane character (a single non-ASCII code point) correctly fails.
 * Non-string values, `String` wrapper objects included, return `false`.
 *
 * @param value - The value to test.
 * @returns `true` when the value is a string and every character is ASCII
 * (including the empty string); `false` otherwise. As a type guard, a `true`
 * result narrows `value` to {@link AsciiString}. The brand keeps the `false`
 * branch sound: a non-ASCII string is still a `string`, so narrowing to plain
 * `string` would wrongly remove `string` from the type when the check fails.
 *
 * @example
 * ```ts
 * isAsciiString('hello world') // => true
 * isAsciiString('café') // => false
 * isAsciiString('') // => true
 * isAsciiString(42) // => false
 * isAsciiString(null) // => false
 * ```
 */
export function isAsciiString(value: unknown): value is AsciiString {
  // The `typeof` check is not only for the type system. `RegExp#test` converts
  // its argument to a string, so without it `null`, `undefined`, and `42` would
  // be tested as `'null'`, `'undefined'`, and `'42'`, and pass.
  return typeof value === 'string' && ASCII_PATTERN.test(value);
}
