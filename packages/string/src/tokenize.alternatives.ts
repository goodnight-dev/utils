// Rejected tokenize implementations, kept runnable so the benchmark can
// substantiate the claims in `tokenize.md` and the parity test can prove which
// ones are actually correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation lives in `tokenize.ts` and is the
// single source of truth; these exist only for comparison. Each reproduces the
// default (whitespace) tokenization — the part the chosen implementation
// optimizes — so they are compared against `tokenize(value)` with no separator.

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

const WHITESPACE_RUN = /\s+/u;

// The whitespace above U+00A0 that the chosen scan enumerates, as a set of
// code points for `tokenizeNonAsciiSet`.
const NON_ASCII_WHITESPACE: ReadonlySet<number> = new Set([
  ...Array.from(
    { length: HAIR_SPACE - EN_QUAD + 1 },
    (_, offset) => EN_QUAD + offset,
  ),
  IDEOGRAPHIC_SPACE,
  LINE_SEPARATOR,
  MEDIUM_MATHEMATICAL_SPACE,
  NARROW_NO_BREAK_SPACE,
  NO_BREAK_SPACE,
  OGHAM_SPACE_MARK,
  PARAGRAPH_SEPARATOR,
  ZERO_WIDTH_NO_BREAK_SPACE,
]);

/**
 * Alternative §5 from the notes: the chosen scan reading each character with
 * `codePointAt`, as `unicorn/prefer-code-point` asks, rather than
 * `charCodeAt`. Correct, because no whitespace code point lies outside the
 * Basic Multilingual Plane, so a whole code point read at a surrogate pair
 * tests the same as its first unit. But slower (see the benchmark), so the
 * scan keeps `charCodeAt` with an override that cites it.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see tokenize.bench.ts
export function tokenizeCodePointAt(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1;

  for (let index = 0; index < length; index++) {
    const code = value.codePointAt(index);
    if (code === undefined) {
      break;
    }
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

/**
 * Split on the space character alone. Tempting for space-separated input and the
 * fastest of these, but **incorrect**: it ignores tabs, line breaks, and Unicode
 * spaces, so it fails parity. Kept only to show that speed does not override
 * correctness; the parity test asserts it diverges.
 */
export function tokenizeNaiveSpace(value: string): string[] {
  return value.split(' ').filter((token) => token !== '');
}

/**
 * Alternative §4 from the notes: the chosen scan split to pass ESLint's
 * complexity cap of 10, with the test for whitespace above U+00A0 moved into a
 * helper and the ASCII tests left inline. Correct, but slower than the
 * one-function scan (see the benchmark), so `tokenize` keeps its scan whole
 * and the scan carries a `complexity` override that cites it.
 */
export function tokenizeNonAsciiHelper(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1;

  for (let index = 0; index < length; index++) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see tokenize.bench.ts
    const code = value.charCodeAt(index);
    const isWhitespace =
      code === SPACE ||
      (code >= CHARACTER_TABULATION && code <= CARRIAGE_RETURN) ||
      (code >= NO_BREAK_SPACE && isNonAsciiWhitespace(code));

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

/**
 * Alternative §4 from the notes, second form: the split of
 * `tokenizeNonAsciiHelper`, but with the test for whitespace above U+00A0 as a
 * lookup in a `Set` of code points rather than a helper's chain of
 * comparisons. Correct, and slower than the one-function scan as well.
 */
export function tokenizeNonAsciiSet(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1;

  for (let index = 0; index < length; index++) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see tokenize.bench.ts
    const code = value.charCodeAt(index);
    const isWhitespace =
      code === SPACE ||
      (code >= CHARACTER_TABULATION && code <= CARRIAGE_RETURN) ||
      (code >= NO_BREAK_SPACE && NON_ASCII_WHITESPACE.has(code));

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

/**
 * Split on a run of whitespace, then drop the empty tokens that leading and
 * trailing whitespace produce. Correct and compact; the regex is ReDoS-safe (one
 * character class, one quantifier — linear, no backtracking). Rejected only on
 * speed: see the benchmark.
 */
export function tokenizeSplitFilter(value: string): string[] {
  return value.split(WHITESPACE_RUN).filter((token) => token !== '');
}

/**
 * Trim first so there are no leading/trailing boundary empties, then split —
 * trading the `filter` pass for a `trim` and an empty-input guard. Produces the
 * same output as the chosen implementation.
 */
export function tokenizeTrimSplit(value: string): string[] {
  const trimmed = value.trim();
  return trimmed === '' ? [] : trimmed.split(WHITESPACE_RUN);
}

/**
 * Alternative §4 from the notes, third form: the split of
 * `tokenizeNonAsciiHelper` taken further, with the whole whitespace test in an
 * `isWhitespaceCode` helper that calls the non-ASCII helper in turn. The most
 * readable of the forms, and correct, but the slowest of them.
 */
export function tokenizeWhitespaceHelper(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1;

  for (let index = 0; index < length; index++) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see tokenize.bench.ts
    if (isWhitespaceCode(value.charCodeAt(index))) {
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

function isNonAsciiWhitespace(code: number): boolean {
  return (
    code === NO_BREAK_SPACE ||
    code === OGHAM_SPACE_MARK ||
    (code >= EN_QUAD && code <= HAIR_SPACE) ||
    code === LINE_SEPARATOR ||
    code === PARAGRAPH_SEPARATOR ||
    code === NARROW_NO_BREAK_SPACE ||
    code === MEDIUM_MATHEMATICAL_SPACE ||
    code === IDEOGRAPHIC_SPACE ||
    code === ZERO_WIDTH_NO_BREAK_SPACE
  );
}

function isWhitespaceCode(code: number): boolean {
  return (
    code === SPACE ||
    (code >= CHARACTER_TABULATION && code <= CARRIAGE_RETURN) ||
    (code >= NO_BREAK_SPACE && isNonAsciiWhitespace(code))
  );
}
