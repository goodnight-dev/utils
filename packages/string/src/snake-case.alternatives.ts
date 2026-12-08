// Rejected snakeCase implementations, kept runnable so the benchmark can
// substantiate the claims in `snake-case.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `snake-case.ts`.

import {
  ASCII_CASE_OFFSET,
  DIGIT_NINE,
  DIGIT_ZERO,
  LATIN_CAPITAL_LETTER_A,
  LATIN_CAPITAL_LETTER_Z,
  LATIN_SMALL_LETTER_A,
  LATIN_SMALL_LETTER_Z,
  MAX_ASCII_CODE_POINT,
} from './code-points';

const UNICODE_ALPHANUMERIC_REGEX = /\p{L}|\p{N}/u;

/**
 * ASCII-only with bitwise case conversion and no Unicode handling. The fastest
 * variant, and deliberately **incorrect** — every non-ASCII byte is treated as
 * a delimiter (dropping accented letters, CJK, non-ASCII digits) and surrogate
 * pairs can be split. Kept only to show that speed does not override
 * correctness; the parity test asserts it diverges.
 */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
export function snakeCaseAsciiOnly(value: string): string {
  let output = '';
  let pendingSeparator = false;
  let prevWasUpper = false;
  let started = false;

  for (let i = 0; i < value.length; i++) {
    const code = value.charCodeAt(i);
    const isUpper =
      code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z;
    const isLower =
      code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
    const isDigit = code >= DIGIT_ZERO && code <= DIGIT_NINE;

    if (!(isUpper || isLower || isDigit)) {
      pendingSeparator = started;
      continue;
    }

    if (started) {
      if (pendingSeparator) {
        output += '_';
      } else if (
        isUpper &&
        (!prevWasUpper ||
          (i + 1 < value.length &&
            value.charCodeAt(i + 1) >= LATIN_SMALL_LETTER_A &&
            value.charCodeAt(i + 1) <= LATIN_SMALL_LETTER_Z))
      ) {
        output += '_';
      }
    }

    pendingSeparator = false;
    output += isUpper
      ? String.fromCharCode(code + ASCII_CASE_OFFSET)
      : value.charAt(i);
    started = true;
    prevWasUpper = isUpper;
  }

  return output;
}

/**
 * Alternative §3 from the notes, second form: the shared engine with its
 * acronym-tail lookahead reading the next character with `codePointAt`
 * rather than `charCodeAt`. Correct, but slower (see the benchmark), so the
 * lookahead keeps `charCodeAt` with an override that cites it.
 */

export function snakeCaseCodePointLookahead(value: string): string {
  const length = value.length;
  const output: string[] = [];

  let pendingSeparator = false;
  let prevWasUpper = false;
  let started = false;
  let i = 0;

  while (i < length) {
    const code = value.charCodeAt(i);

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code <= MAX_ASCII_CODE_POINT) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        pendingSeparator = started;
        i++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + ASCII_CASE_OFFSET)
        : value.charAt(i);
      step = 1;
    } else {
      const codePoint = value.codePointAt(i);
      if (codePoint === undefined) {
        break;
      }
      const raw = String.fromCodePoint(codePoint);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        pendingSeparator = started;
        i += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      pendingSeparator ||
      startsWordByCodePoint(value, i + step, started, isUpper, prevWasUpper)
    ) {
      output.push('_');
    }

    pendingSeparator = false;
    output.push(character);
    started = true;
    prevWasUpper = isUpper;
    i += step;
  }

  return output.join('');
}

/**
 * Alternative §3 from the notes, first form: the shared engine reading each
 * character with `codePointAt`, as `unicorn/prefer-code-point` asks, and
 * reusing that code point on the non-ASCII path instead of reading it a second
 * time. Correct, but slower (see the benchmark), so `toDelimitedCase` keeps
 * `charCodeAt` in its loop with an override that cites it.
 */

export function snakeCaseCodePointLoop(value: string): string {
  const length = value.length;
  const output: string[] = [];

  let pendingSeparator = false;
  let prevWasUpper = false;
  let started = false;
  let i = 0;

  while (i < length) {
    const code = value.codePointAt(i);
    if (code === undefined) {
      break;
    }

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code <= MAX_ASCII_CODE_POINT) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        pendingSeparator = started;
        i++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + ASCII_CASE_OFFSET)
        : value.charAt(i);
      step = 1;
    } else {
      const raw = String.fromCodePoint(code);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        pendingSeparator = started;
        i += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      pendingSeparator ||
      startsWord(value, i + step, started, isUpper, prevWasUpper)
    ) {
      output.push('_');
    }

    pendingSeparator = false;
    output.push(character);
    started = true;
    prevWasUpper = isUpper;
    i += step;
  }

  return output.join('');
}

/**
 * The readable approach: insert boundaries with two regex passes, then split
 * on delimiters, lowercase, and join. Correct, but pays the regex engine on the
 * whole string for every call rather than classifying inline with an ASCII fast
 * path.
 */
export function snakeCaseRegex(value: string): string {
  return value
    .replace(/([\p{Ll}\p{Lo}\p{N}])(\p{Lu})/gu, '$1_$2') // word|Word
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1_$2') // acroNymTail
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join('_');
}

function isAsciiLowercaseOrDigit(code: number): boolean {
  return (
    (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z) ||
    (code >= DIGIT_ZERO && code <= DIGIT_NINE)
  );
}

function isAsciiUppercase(code: number): boolean {
  return code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z;
}

// The engine's lookahead, as shipped: `charCodeAt` first.
function isLowercaseAt(value: string, index: number): boolean {
  if (index >= value.length) {
    return false;
  }
  const code = value.charCodeAt(index);
  if (code <= MAX_ASCII_CODE_POINT) {
    return code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
  }
  const codePoint = value.codePointAt(index);
  if (codePoint === undefined) {
    return false;
  }
  const character = String.fromCodePoint(codePoint);
  return character.toUpperCase() !== character;
}

// The lookahead in the form `unicorn/prefer-code-point` asks for.
function isLowercaseAtByCodePoint(value: string, index: number): boolean {
  const code = value.codePointAt(index);
  if (code === undefined) {
    return false;
  }
  if (code <= MAX_ASCII_CODE_POINT) {
    return code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
  }
  const character = String.fromCodePoint(code);
  return character.toUpperCase() !== character;
}

function startsWord(
  value: string,
  next: number,
  started: boolean,
  isUpper: boolean,
  prevWasUpper: boolean,
): boolean {
  return started && isUpper && (!prevWasUpper || isLowercaseAt(value, next));
}

function startsWordByCodePoint(
  value: string,
  next: number,
  started: boolean,
  isUpper: boolean,
  prevWasUpper: boolean,
): boolean {
  return (
    started &&
    isUpper &&
    (!prevWasUpper || isLowercaseAtByCodePoint(value, next))
  );
}
