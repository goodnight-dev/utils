// Rejected capitalize implementations, kept runnable so the benchmark can
// substantiate the claims in `capitalize.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `capitalize.ts` and is the single source of truth; these exist only for
// comparison.

import {
  HIGH_SURROGATE_START,
  LOW_SURROGATE_START,
  MAX_BMP_CODE_POINT,
  SURROGATE_MASK,
  SURROGATE_PAIR_LENGTH,
} from './code-points';

// shared across calls: constructing a Segmenter per call would only make this
// candidate look worse than its best form
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

/**
 * The previous shipped implementation: `charAt(0)` takes one UTF-16 code unit.
 * Fastest, and **incorrect** — for a first letter outside the Basic
 * Multilingual Plane it uppercases half a surrogate pair, which is a no-op, so
 * the letter is never capitalized. Kept only to show what the fix costs; the
 * parity test asserts it diverges.
 */
export function capitalizeCharAt(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
}

/**
 * Ask `codePointAt(0)` whether the first character is above U+FFFF, and so a
 * two-unit surrogate pair. It only reports such a code point for a well-formed
 * pair, so a lone surrogate stays one unit; `''` yields `undefined`.
 */
export function capitalizeCodePointAt(value: string): string {
  const firstLength =
    (value.codePointAt(0) ?? 0) > MAX_BMP_CODE_POINT
      ? SURROGATE_PAIR_LENGTH
      : 1;
  return (
    value.slice(0, firstLength).toUpperCase() +
    value.slice(firstLength).toLowerCase()
  );
}

/**
 * Alternative §5 from the notes: uppercase the whole first grapheme cluster.
 * The broadest notion of "first character", via `Intl.Segmenter`.
 */
export function capitalizeSegmenter(value: string): string {
  const first = graphemes.segment(value).containing(0);
  if (first === undefined) {
    return value;
  }
  const firstLength = first.segment.length;
  return (
    value.slice(0, firstLength).toUpperCase() +
    value.slice(firstLength).toLowerCase()
  );
}

/**
 * Detect the surrogate pair by hand: the first unit must be a high surrogate
 * (`0xD800`–`0xDBFF`) and the second a low one (`0xDC00`–`0xDFFF`). Same
 * semantics as `codePointAt`, checked with two `charCodeAt` reads and bit masks
 * instead. `NaN & SURROGATE_MASK` is `0`, so an empty or one-unit string falls through
 * without a guard.
 */
/* eslint-disable unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see capitalize.bench.ts */
export function capitalizeSurrogateMask(value: string): string {
  const firstLength =
    (value.charCodeAt(0) & SURROGATE_MASK) === HIGH_SURROGATE_START &&
    (value.charCodeAt(1) & SURROGATE_MASK) === LOW_SURROGATE_START
      ? SURROGATE_PAIR_LENGTH
      : 1;
  return (
    value.slice(0, firstLength).toUpperCase() +
    value.slice(firstLength).toLowerCase()
  );
}
/* eslint-enable unicorn/prefer-code-point -- the rejected alternative ends here */
