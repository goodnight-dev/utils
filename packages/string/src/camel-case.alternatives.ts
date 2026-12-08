// Rejected camelCase implementations, kept runnable so the benchmark can
// substantiate the claims in `camel-case.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `camel-case.ts` and is the single source of truth; these exist only for
// comparison.

import {
  ASCII_CASE_OFFSET,
  DIGIT_NINE,
  DIGIT_ZERO,
  LATIN_CAPITAL_LETTER_A,
  LATIN_CAPITAL_LETTER_Z,
  LATIN_SMALL_LETTER_A,
  LATIN_SMALL_LETTER_Z,
  MAX_ASCII_CODE_POINT,
  MAX_BMP_CODE_POINT,
  SURROGATE_PAIR_LENGTH,
} from './code-points';

const UNICODE_ALPHANUMERIC_REGEX = /\p{L}|\p{N}/u;

/**
 * Alternative §6 from the notes: the chosen implementation split to pass
 * ESLint's complexity cap of 10, with the ASCII alphanumeric test moved into a
 * helper and nothing else changed. Correct, but slower than the one-function
 * loop (see the benchmark), so `camelCase` stays whole and carries a
 * `complexity` override that cites it.
 */
export function camelCaseAlphanumericHelper(value: string): string {
  const length = value.length;
  const output = new Array<string>(length);

  let capitalizeNext = false;
  let i = 0;
  let outIndex = 0;
  let started = false;

  while (i < length) {
    const code = value.charCodeAt(i);

    if (isAsciiLetterOrDigit(code)) {
      const character = value.charAt(i);
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
      i++;
      continue;
    }

    if (code <= MAX_ASCII_CODE_POINT) {
      capitalizeNext = started;
      i++;
      continue;
    }

    const codePoint = value.codePointAt(i);
    if (codePoint === undefined) {
      break;
    }
    const character = String.fromCodePoint(codePoint);
    const charLength =
      codePoint > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
    i += charLength;
  }

  output.length = outIndex;
  return output.join('');
}

/**
 * Alternative §7 from the notes, second form: the chosen implementation with
 * its output array made by `Array.from({ length })`, as
 * `unicorn/no-new-array` asks, rather than `new Array(length)`. Correct, but
 * `Array.from` fills every slot before the loop writes it, which makes it far
 * slower (see the benchmark), so `camelCase` keeps `new Array(length)` with
 * an override that cites it.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see camel-case.bench.ts
export function camelCaseArrayFrom(value: string): string {
  const length = value.length;
  const output = Array.from<string>({ length });

  let capitalizeNext = false;
  let i = 0;
  let outIndex = 0;
  let started = false;

  while (i < length) {
    const code = value.charCodeAt(i);
    const isAsciiAlphanumeric =
      (code >= DIGIT_ZERO && code <= DIGIT_NINE) ||
      (code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z) ||
      (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z);

    if (isAsciiAlphanumeric) {
      const character = value.charAt(i);
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
      i++;
      continue;
    }

    if (code <= MAX_ASCII_CODE_POINT) {
      capitalizeNext = started;
      i++;
      continue;
    }

    const codePoint = value.codePointAt(i);
    if (codePoint === undefined) {
      break;
    }
    const character = String.fromCodePoint(codePoint);
    const charLength =
      codePoint > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
    i += charLength;
  }

  output.length = outIndex;
  return output.join('');
}

/**
 * Alternative §4 from the notes: ASCII-only with bitwise case conversion and
 * no Unicode handling at all. The fastest variant, and deliberately
 * **incorrect** — it treats every non-ASCII byte as a delimiter (dropping
 * accented letters, CJK, non-ASCII digits) and can split surrogate pairs. Kept
 * only to demonstrate that speed does not override correctness; the parity test
 * asserts it diverges.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see camel-case.bench.ts
export function camelCaseAsciiBitwise(value: string): string {
  let output = '';
  let capitalizeNext = false;
  let started = false;

  for (let i = 0; i < value.length; i++) {
    let code = value.charCodeAt(i);
    const isUpper =
      code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z;
    const isLower =
      code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
    const isDigit = code >= DIGIT_ZERO && code <= DIGIT_NINE;

    if (isUpper || isLower || isDigit) {
      if (capitalizeNext && isLower) {
        code -= ASCII_CASE_OFFSET; // to upper
      } else if (!capitalizeNext && isUpper) {
        code += ASCII_CASE_OFFSET; // to lower
      }
      output += String.fromCharCode(code);
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
  }

  return output;
}

/**
 * Alternative §6 from the notes, second form: the split of
 * `camelCaseAlphanumericHelper`, but with the ASCII range tested first, so a
 * non-ASCII character skips the alphanumeric ranges and an ASCII one then takes
 * the helper. Correct, and slower than the one-function loop as well.
 */
export function camelCaseAsciiFirstHelper(value: string): string {
  const length = value.length;
  const output = new Array<string>(length);

  let capitalizeNext = false;
  let i = 0;
  let outIndex = 0;
  let started = false;

  while (i < length) {
    const code = value.charCodeAt(i);

    if (code <= MAX_ASCII_CODE_POINT) {
      if (isAsciiLetterOrDigit(code)) {
        const character = value.charAt(i);
        output[outIndex++] = capitalizeNext
          ? character.toUpperCase()
          : character.toLowerCase();
        capitalizeNext = false;
        started = true;
      } else {
        capitalizeNext = started;
      }
      i++;
      continue;
    }

    const codePoint = value.codePointAt(i);
    if (codePoint === undefined) {
      break;
    }
    const character = String.fromCodePoint(codePoint);
    const charLength =
      codePoint > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
    i += charLength;
  }

  output.length = outIndex;
  return output.join('');
}

/**
 * Alternative §7 from the notes, first form: the chosen implementation
 * reading each character with `codePointAt`, as `unicorn/prefer-code-point`
 * asks, and reusing that code point on the non-ASCII path instead of reading
 * it a second time. Correct, but slower (see the benchmark), so `camelCase`
 * keeps `charCodeAt` with an override that cites it.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see camel-case.bench.ts
export function camelCaseCodePointAt(value: string): string {
  const length = value.length;
  const output = new Array<string>(length);

  let capitalizeNext = false;
  let i = 0;
  let outIndex = 0;
  let started = false;

  while (i < length) {
    const code = value.codePointAt(i);
    if (code === undefined) {
      break;
    }
    const isAsciiAlphanumeric =
      (code >= DIGIT_ZERO && code <= DIGIT_NINE) ||
      (code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z) ||
      (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z);

    if (isAsciiAlphanumeric) {
      const character = value.charAt(i);
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
      i++;
      continue;
    }

    if (code <= MAX_ASCII_CODE_POINT) {
      capitalizeNext = started;
      i++;
      continue;
    }

    const character = String.fromCodePoint(code);
    const charLength = code > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output[outIndex++] = capitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
    i += charLength;
  }

  output.length = outIndex;
  return output.join('');
}

/**
 * Alternative §2 from the notes: iterate by code point with `for...of`.
 * Correct (handles surrogate pairs natively), but cannot pre-size the output
 * array, so it falls back to `push`.
 */
export function camelCaseForOf(value: string): string {
  const output: string[] = [];
  let capitalizeNext = false;
  let started = false;

  for (const character of value) {
    if (!UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      capitalizeNext = started;
      continue;
    }
    output.push(
      capitalizeNext ? character.toUpperCase() : character.toLowerCase(),
    );
    capitalizeNext = false;
    started = true;
  }

  return output.join('');
}

/**
 * The chosen algorithm exactly, but with `push` instead of a pre-sized array.
 * Isolates the contribution of the pre-sized-array optimization: same logic,
 * same correctness, different allocation strategy.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see camel-case.bench.ts
export function camelCasePush(value: string): string {
  const length = value.length;
  const output: string[] = [];

  let capitalizeNext = false;
  let i = 0;
  let started = false;

  while (i < length) {
    const code = value.charCodeAt(i);
    const isAsciiAlphanumeric =
      (code >= DIGIT_ZERO && code <= DIGIT_NINE) ||
      (code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z) ||
      (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z);

    if (isAsciiAlphanumeric) {
      const character = value.charAt(i);
      output.push(
        capitalizeNext ? character.toUpperCase() : character.toLowerCase(),
      );
      capitalizeNext = false;
      started = true;
      i++;
      continue;
    }

    if (code <= MAX_ASCII_CODE_POINT) {
      capitalizeNext = started;
      i++;
      continue;
    }

    const codePoint = value.codePointAt(i);
    if (codePoint === undefined) {
      break;
    }
    const character = String.fromCodePoint(codePoint);
    const charLength =
      codePoint > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output.push(
        capitalizeNext ? character.toUpperCase() : character.toLowerCase(),
      );
      capitalizeNext = false;
      started = true;
    } else {
      capitalizeNext = started;
    }
    i += charLength;
  }

  return output.join('');
}

function isAsciiLetterOrDigit(code: number): boolean {
  return (
    (code >= DIGIT_ZERO && code <= DIGIT_NINE) ||
    (code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z) ||
    (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z)
  );
}
