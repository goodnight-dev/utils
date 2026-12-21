// Rejected kebabCase implementations, kept runnable so the benchmark can
// substantiate the claims in `kebab-case.md` and the parity test can prove which
// ones are actually correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation lives in `kebab-case.ts`, which
// calls the shared `toDelimitedCase` engine with a hyphen.

import {
  ASCII_CASE_OFFSET,
  DIGIT_NINE,
  DIGIT_ZERO,
  LATIN_CAPITAL_LETTER_A,
  LATIN_CAPITAL_LETTER_Z,
  LATIN_SMALL_LETTER_A,
  LATIN_SMALL_LETTER_Z,
} from './code-points';
import { snakeCase } from './snake-case';

/**
 * ASCII-only with bitwise case conversion and no Unicode handling. The fastest
 * variant, and deliberately **incorrect** — every non-ASCII byte is treated as
 * a delimiter (dropping accented letters, CJK, non-ASCII digits) and surrogate
 * pairs can be split. Kept only to show that speed does not override
 * correctness; the parity test asserts it diverges.
 */
/* eslint-disable unicorn/no-duplicate-if-branches, unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see kebab-case.bench.ts */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see kebab-case.bench.ts
export function kebabCaseAsciiOnly(value: string): string {
  let output = '';
  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;

  for (let index = 0; index < value.length; index++) {
    const code = value.charCodeAt(index);
    const isUpper =
      code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z;
    const isLower =
      code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
    const isDigit = code >= DIGIT_ZERO && code <= DIGIT_NINE;

    if (!(isUpper || isLower || isDigit)) {
      isSeparatorPending = hasStarted;
      continue;
    }

    if (hasStarted) {
      if (isSeparatorPending) {
        output += '-';
      } else if (
        isUpper &&
        (!wasPreviousUpper ||
          (index + 1 < value.length &&
            value.charCodeAt(index + 1) >= LATIN_SMALL_LETTER_A &&
            value.charCodeAt(index + 1) <= LATIN_SMALL_LETTER_Z))
      ) {
        output += '-';
      }
    }

    isSeparatorPending = false;
    output += isUpper
      ? String.fromCharCode(code + ASCII_CASE_OFFSET)
      : value.charAt(index);
    hasStarted = true;
    wasPreviousUpper = isUpper;
  }

  return output;
}
/* eslint-enable unicorn/no-duplicate-if-branches, unicorn/prefer-code-point -- the rejected alternative ends here */

/**
 * The readable approach: insert boundaries with two regex passes, then split on
 * delimiters, lowercase, and join. Correct, but pays the regex engine on the
 * whole string for every call rather than classifying inline with an ASCII fast
 * path — the same trade-off documented for `snakeCase`.
 */
/* eslint-disable regexp/no-super-linear-move, regexp/prefer-lookaround, regexp/prefer-named-capture-group, unicorn/prefer-string-replace-all -- a rejected alternative, kept as benchmarked; see kebab-case.bench.ts */
export function kebabCaseRegex(value: string): string {
  return value
    .replace(/([\p{Ll}\p{Lo}\p{N}])(\p{Lu})/gu, '$1-$2') // word|Word
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1-$2') // acroNymTail
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join('-');
}
/* eslint-enable regexp/no-super-linear-move, regexp/prefer-lookaround, regexp/prefer-named-capture-group, unicorn/prefer-string-replace-all -- the rejected alternative ends here */

/**
 * Delegate to `snakeCase` and swap the separators. The obvious "don't repeat the
 * algorithm" move, and genuinely correct: `snakeCase` only ever emits `_` as a
 * word separator, so replacing every `_` with `-` yields exactly kebab-case.
 * Rejected as the chosen form because it runs the full conversion and then a
 * second pass over the whole result to rewrite separators (plus an extra string
 * allocation), where sharing the engine does it in one pass. It also couples
 * kebab-case's correctness to an internal detail of `snakeCase`'s output. See
 * the benchmark in `kebab-case.md`.
 */
export function kebabCaseViaSnake(value: string): string {
  return snakeCase(value).replaceAll('_', '-');
}
