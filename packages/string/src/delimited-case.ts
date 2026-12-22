// Shared word-splitting engine for the delimiter-joined case converters —
// `snakeCase` (joins with `_`) and `kebabCase` (joins with `-`). They are the
// same algorithm differing only in one character, so it lives here once rather
// than in two near-identical copies.
//
// Repo-only in spirit: `toDelimitedCase` is never re-exported from the barrel,
// so it is not part of the package's public surface. It is not dead weight,
// though — because the package is `sideEffects: false`, a bundler pulls this
// engine in only for whichever converter a consumer actually imports, and only
// once when they import both. See `snake-case.md` and `kebab-case.md`.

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

// cold-path classification for non-ASCII code points; ASCII is classified with
// numeric comparisons
const UNICODE_ALPHANUMERIC_REGEX = /\p{L}|\p{N}/u;

// The values `isWordStart` decides from, in one options object, as
// `max-params` asks of a function with more than three parameters. The object
// costs nothing measurable in this loop: the form with five parameters measured
// a tie. See snake-case.bench.ts.
interface WordStartOptions {
  readonly hasStarted: boolean;
  readonly isUpper: boolean;
  readonly next: number;
  readonly value: string;
  readonly wasPreviousUpper: boolean;
}

/**
 * Lowercase every word in `value` and join the words with `separator`. A word
 * boundary is any of: a run of non-alphanumeric characters (dropped), a
 * lower-or-digit followed by an uppercase letter (`fooBar`), or the tail of an
 * acronym (`XMLHttp`). Word detection and casing are both Unicode-correct, not
 * ASCII-only.
 *
 * This is the shared engine behind {@link snakeCase} (`separator: '_'`) and
 * {@link kebabCase} (`separator: '-'`); the converters differ only in the
 * joining character, so the one-pass algorithm lives here.
 *
 * @param value - The string to convert.
 * @param separator - The single character placed between words.
 * @returns The delimited, lowercased string. An empty string is returned
 * unchanged.
 *
 * @example
 * ```ts
 * toDelimitedCase('XMLHttpRequest', '_') // => 'xml_http_request'
 * toDelimitedCase('fooBar baz', '-') // => 'foo-bar-baz'
 * ```
 */
export function toDelimitedCase(value: string, separator: string): string {
  const length = value.length;
  // push, not a pre-sized array: a camelHump inserts the separator without
  // consuming an input character, so the output can be longer than `value`,
  // which defeats the cheap `new Array(length)` bound that camelCase relies on.
  const output: string[] = [];

  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;
  let index = 0;

  while (index < length) {
    // eslint-disable-next-line unicorn/prefer-code-point -- codePointAt measured slower in this loop; see snake-case.bench.ts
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
      step = raw.length; // a surrogate pair is two code units, the rest one
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        isSeparatorPending = hasStarted;
        index += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw; // a distinct lowercase form means it was upper
    }

    // a pending separator implies output has begun: it is only ever set to
    // `hasStarted`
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
      output.push(separator);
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

// lookahead for the acronym-tail boundary (the `R` in `HTTPResponse`) — the
// only place the algorithm needs to peek past the current character
function isLowercaseAt(value: string, index: number): boolean {
  if (index >= value.length) {
    return false;
  }
  // eslint-disable-next-line unicorn/prefer-code-point -- codePointAt measured slower in this lookahead; see snake-case.bench.ts
  const code = value.charCodeAt(index);
  if (code <= MAX_ASCII_CODE_POINT) {
    return code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z;
  }
  // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- index < length, as the check above ensures, where codePointAt always returns a number
  const codePoint = value.codePointAt(index)!;
  const character = String.fromCodePoint(codePoint);
  return character.toUpperCase() !== character;
}

// a new word starts at an uppercase letter once output has begun: after a
// lower/digit/caseless run, or at the tail of an acronym; `&&` keeps the
// lookahead for that last case only
function isWordStart(options: WordStartOptions): boolean {
  return (
    options.hasStarted &&
    options.isUpper &&
    (!options.wasPreviousUpper || isLowercaseAt(options.value, options.next))
  );
}
