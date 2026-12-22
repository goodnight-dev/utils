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

/** The values the word-start tests decide from, as one options object. */
interface WordStartOptions {
  readonly hasStarted: boolean;
  readonly isUpper: boolean;
  readonly next: number;
  readonly value: string;
  readonly wasPreviousUpper: boolean;
}

/**
 * ASCII-only with bitwise case conversion and no Unicode handling. The fastest
 * variant, and deliberately **incorrect** — every non-ASCII byte is treated as
 * a delimiter (dropping accented letters, CJK, non-ASCII digits) and surrogate
 * pairs can be split. Kept only to show that speed does not override
 * correctness; the parity test asserts it diverges.
 */
/* eslint-disable unicorn/no-duplicate-if-branches, unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts */
// eslint-disable-next-line complexity -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
export function snakeCaseAsciiOnly(value: string): string {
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
        output += '_';
      } else if (
        isUpper &&
        (!wasPreviousUpper ||
          (index + 1 < value.length &&
            value.charCodeAt(index + 1) >= LATIN_SMALL_LETTER_A &&
            value.charCodeAt(index + 1) <= LATIN_SMALL_LETTER_Z))
      ) {
        output += '_';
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
 * Alternative §3 from the notes, second form: the shared engine with its
 * acronym-tail lookahead reading the next character with `codePointAt`
 * rather than `charCodeAt`. Correct, but slower (see the benchmark), so the
 * lookahead keeps `charCodeAt` with an override that cites it.
 */

export function snakeCaseCodePointLookahead(value: string): string {
  const length = value.length;
  const output: string[] = [];

  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;
  let index = 0;

  while (index < length) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
    const code = value.charCodeAt(index);

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code <= MAX_ASCII_CODE_POINT) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        isSeparatorPending = hasStarted;
        index++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + ASCII_CASE_OFFSET)
        : value.charAt(index);
      step = 1;
    } else {
      const codePoint = value.codePointAt(index);
      if (codePoint === undefined) {
        break;
      }
      const raw = String.fromCodePoint(codePoint);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        isSeparatorPending = hasStarted;
        index += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      isSeparatorPending ||
      isWordStartByCodePoint({
        hasStarted,
        isUpper,
        next: index + step,
        value,
        wasPreviousUpper,
      })
    ) {
      output.push('_');
    }

    isSeparatorPending = false;
    output.push(character);
    hasStarted = true;
    wasPreviousUpper = isUpper;
    index += step;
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

  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;
  let index = 0;

  while (index < length) {
    const code = value.codePointAt(index);
    if (code === undefined) {
      break;
    }

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code <= MAX_ASCII_CODE_POINT) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        isSeparatorPending = hasStarted;
        index++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + ASCII_CASE_OFFSET)
        : value.charAt(index);
      step = 1;
    } else {
      const raw = String.fromCodePoint(code);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        isSeparatorPending = hasStarted;
        index += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      isSeparatorPending ||
      isWordStart({
        hasStarted,
        isUpper,
        next: index + step,
        value,
        wasPreviousUpper,
      })
    ) {
      output.push('_');
    }

    isSeparatorPending = false;
    output.push(character);
    hasStarted = true;
    wasPreviousUpper = isUpper;
    index += step;
  }

  return output.join('');
}

/**
 * The readable approach: insert boundaries with two regex passes, then split
 * on delimiters, lowercase, and join. Correct, but pays the regex engine on the
 * whole string for every call rather than classifying inline with an ASCII fast
 * path.
 */
/* eslint-disable regexp/no-super-linear-move, regexp/prefer-lookaround, regexp/prefer-named-capture-group, unicorn/prefer-string-replace-all -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts */
export function snakeCaseRegex(value: string): string {
  return value
    .replace(/([\p{Ll}\p{Lo}\p{N}])(\p{Lu})/gu, '$1_$2') // word|Word
    .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1_$2') // acroNymTail
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
    .map((word) => word.toLowerCase())
    .join('_');
}
/* eslint-enable regexp/no-super-linear-move, regexp/prefer-lookaround, regexp/prefer-named-capture-group, unicorn/prefer-string-replace-all -- the rejected alternative ends here */

/**
 * Alternative §4 from the notes: the shared engine with its word-start test
 * taking its five values as parameters of their own, as it did before
 * `max-params` capped a function at three. Correct, and as fast as the shipped
 * options object (see the benchmark), so it gives way to the form the rule
 * asks for.
 */
export function snakeCaseWordStartParameters(value: string): string {
  const length = value.length;
  const output: string[] = [];

  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;
  let index = 0;

  while (index < length) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
    const code = value.charCodeAt(index);

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code <= MAX_ASCII_CODE_POINT) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        isSeparatorPending = hasStarted;
        index++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + ASCII_CASE_OFFSET)
        : value.charAt(index);
      step = 1;
    } else {
      // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the loop runs while index < length, where codePointAt always returns a number
      const codePoint = value.codePointAt(index)!;
      const raw = String.fromCodePoint(codePoint);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        isSeparatorPending = hasStarted;
        index += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      isSeparatorPending ||
      isWordStartFromParameters(
        value,
        index + step,
        hasStarted,
        isUpper,
        wasPreviousUpper,
      )
    ) {
      output.push('_');
    }

    isSeparatorPending = false;
    output.push(character);
    hasStarted = true;
    wasPreviousUpper = isUpper;
    index += step;
  }

  return output.join('');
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
  // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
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

// The engine's word-start test, as shipped.
function isWordStart(options: WordStartOptions): boolean {
  return (
    options.hasStarted &&
    options.isUpper &&
    (!options.wasPreviousUpper || isLowercaseAt(options.value, options.next))
  );
}

// The word-start test over the lookahead in the form `unicorn/prefer-code-point`
// asks for.
function isWordStartByCodePoint(options: WordStartOptions): boolean {
  return (
    options.hasStarted &&
    options.isUpper &&
    (!options.wasPreviousUpper ||
      isLowercaseAtByCodePoint(options.value, options.next))
  );
}

// The word-start test with its five values as parameters of their own.
// eslint-disable-next-line @typescript-eslint/max-params -- a rejected alternative, kept as benchmarked; see snake-case.bench.ts
function isWordStartFromParameters(
  value: string,
  next: number,
  hasStarted: boolean,
  isUpper: boolean,
  wasPreviousUpper: boolean,
): boolean {
  return (
    hasStarted && isUpper && (!wasPreviousUpper || isLowercaseAt(value, next))
  );
}
