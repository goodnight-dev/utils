import {
  CARRIAGE_RETURN,
  CHARACTER_TABULATION,
  EN_QUAD,
  HAIR_SPACE,
  IDEOGRAPHIC_SPACE,
  LINE_SEPARATOR,
  MEDIUM_MATHEMATICAL_SPACE,
  NARROW_NO_BREAK_SPACE,
  NO_BREAK_SPACE,
  OGHAM_SPACE_MARK,
  PARAGRAPH_SEPARATOR,
  SPACE,
  ZERO_WIDTH_NO_BREAK_SPACE,
} from './code-points';

/** Options for {@link tokenize}. */
export interface TokenizeOptions {
  /**
   * What to split on. Matched **literally** — never compiled as a pattern — so a
   * caller cannot introduce a regular expression, and therefore cannot introduce
   * a ReDoS vector, through this option. An empty string (`''`) splits into
   * individual code points. Defaults to runs of whitespace.
   */
  readonly separator?: string;
}

/**
 * Split a string into an array of non-empty tokens.
 *
 * By default, splits on runs of Unicode whitespace: leading, trailing, and
 * repeated whitespace never produce empty tokens, so an empty or whitespace-only
 * string yields `[]`. Pass `separator` to split on a literal string instead; it
 * is matched literally (never as a regular expression), and empty tokens are
 * still dropped, so splitting `'/usr/local/bin'` on `'/'` gives
 * `['usr', 'local', 'bin']`. A `''` separator splits into code points without
 * breaking a surrogate pair.
 *
 * Only non-empty tokens are returned. For raw splitting that preserves empty
 * fields (CSV-style), use `String.prototype.split` directly.
 *
 * @param value - The string to split.
 * @param options - Tokenization options.
 * @returns The array of non-empty tokens; `[]` when there are none.
 *
 * @example
 * ```ts
 * tokenize('  foo\tbar\nbaz ') // => ['foo', 'bar', 'baz']
 * tokenize('') // => []
 * tokenize('/usr/local/bin', { separator: '/' }) // => ['usr', 'local', 'bin']
 * tokenize('a,b,,c', { separator: ',' }) // => ['a', 'b', 'c']
 * tokenize('héllo', { separator: '' }) // => ['h', 'é', 'l', 'l', 'o']
 * ```
 */
export function tokenize(value: string, options?: TokenizeOptions): string[] {
  const separator = options?.separator;

  if (separator === undefined) {
    return tokenizeWhitespace(value);
  }

  if (separator === '') {
    // Spreading iterates by code point, so a surrogate pair stays intact —
    // unlike `value.split('')`, which would split it into two lone surrogates.
    // This is code-point granularity: a grapheme cluster (a ZWJ emoji, or a base
    // letter plus a combining mark) still decomposes into its code points, the
    // same way the rest of this package treats graphemes.
    // eslint-disable-next-line @typescript-eslint/no-misused-spread -- splitting by code point is the intended behavior, as the comment above says
    return [...value];
  }

  // A literal-string split never treats `separator` as a pattern, so there is
  // no caller-supplied-regex surface here; empty tokens are dropped so leading,
  // trailing, and repeated separators do not yield `''`.
  return value.split(separator).filter((token) => token !== '');
}

/**
 * Whitespace tokenization: a hand-rolled scan rather than `value.split(/\s+/)`.
 * The benchmark (see `tokenize.md`) shows the scan is faster, and it removes the
 * regex entirely. `\s+` was a correct, ReDoS-safe candidate — a single
 * character class with one quantifier is linear and cannot backtrack — but the
 * scan wins on speed, so there is no reason to keep even a safe regex.
 *
 * @param value - The string to split at its whitespace.
 * @returns The runs of characters between whitespace, in order. There is no
 * empty token: leading, trailing, and repeated whitespace yields none.
 *
 * @example
 * ```ts
 * tokenizeWhitespace('  a\tb\nc  ') // => ['a', 'b', 'c']
 * ```
 */
// eslint-disable-next-line complexity -- splitting this hot scan under the cap measured slower; see tokenize.bench.ts
function tokenizeWhitespace(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1; // index where the current token began; -1 means "in whitespace"

  for (let index = 0; index < length; index++) {
    // eslint-disable-next-line unicorn/prefer-code-point -- codePointAt measured slower in this loop; see tokenize.bench.ts
    const code = value.charCodeAt(index);
    // ASCII whitespace (space, tab, the four line breaks) is by far the most
    // common, so it is tested first; the rare Unicode space separators sit
    // behind a single `>= NO_BREAK_SPACE` guard, letting letters and digits
    // fall through fast.
    const isWhitespace =
      code === SPACE ||
      (code >= CHARACTER_TABULATION && code <= CARRIAGE_RETURN) ||
      (code >= NO_BREAK_SPACE &&
        (code === NO_BREAK_SPACE ||
          code === OGHAM_SPACE_MARK ||
          (code >= EN_QUAD && code <= HAIR_SPACE) ||
          code === LINE_SEPARATOR ||
          code === PARAGRAPH_SEPARATOR ||
          code === NARROW_NO_BREAK_SPACE ||
          code === MEDIUM_MATHEMATICAL_SPACE ||
          code === IDEOGRAPHIC_SPACE ||
          code === ZERO_WIDTH_NO_BREAK_SPACE));

    if (isWhitespace) {
      if (start !== -1) {
        tokens.push(value.slice(start, index));
        start = -1;
      }
    } else if (start === -1) {
      start = index;
    }
  }

  if (start !== -1) {
    tokens.push(value.slice(start, length));
  }

  return tokens;
}
