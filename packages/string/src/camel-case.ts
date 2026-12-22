import {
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

// for Unicode fallback detection
const UNICODE_ALPHANUMERIC_REGEX = /\p{L}|\p{N}/u;

/**
 * Convert a string to camelCase. Any run of non-alphanumeric characters is a
 * word boundary and is dropped from the output; word detection and casing are
 * both Unicode-correct, not ASCII-only.
 *
 * @param value - The string to convert.
 * @returns The camelCase string. An empty string is returned unchanged.
 *
 * @example
 * ```ts
 * camelCase('hello world') // => 'helloWorld'
 * camelCase('foo_bar') // => 'fooBar'
 * camelCase('baz-qux') // => 'bazQux'
 * camelCase('  leading and trailing  ') // => 'leadingAndTrailing'
 * camelCase('--multiple---separators--') // => 'multipleSeparators'
 * camelCase('héllo wörld') // => 'hélloWörld'
 * ```
 */
// eslint-disable-next-line complexity -- splitting this hot loop under the cap measured slower; see camel-case.bench.ts
export function camelCase(value: string): string {
  const length = value.length;
  // eslint-disable-next-line unicorn/no-new-array -- Array.from({ length }) measured 2.5 times slower; see camel-case.bench.ts
  const output = new Array<string>(length);

  let shouldCapitalizeNext = false;
  let index = 0;
  let outIndex = 0;
  let hasStarted = false;

  while (index < length) {
    // eslint-disable-next-line unicorn/prefer-code-point -- codePointAt measured slower in this loop; see camel-case.bench.ts
    const code = value.charCodeAt(index);
    // ASCII character fast path, skipping any regex checks for non-alphanumeric
    const isAsciiAlphanumeric =
      (code >= DIGIT_ZERO && code <= DIGIT_NINE) ||
      (code >= LATIN_CAPITAL_LETTER_A && code <= LATIN_CAPITAL_LETTER_Z) ||
      (code >= LATIN_SMALL_LETTER_A && code <= LATIN_SMALL_LETTER_Z);

    if (isAsciiAlphanumeric) {
      const asciiCharacter = value.charAt(index);
      output[outIndex++] = shouldCapitalizeNext
        ? asciiCharacter.toUpperCase()
        : asciiCharacter.toLowerCase();
      shouldCapitalizeNext = false;
      hasStarted = true;
      index++;
      continue;
    }

    // any other ASCII byte is a non-alphanumeric delimiter: dropped, and it
    // marks the next alphanumeric for capitalization. Catching the whole ASCII
    // range here (not just space/hyphen/underscore) means the Unicode regex
    // below never runs on ASCII input at all.
    if (code <= MAX_ASCII_CODE_POINT) {
      shouldCapitalizeNext = hasStarted;
      index++;
      continue;
    }

    // non-ascii: full code point handling with a regex check for alphanumeric
    // eslint-disable-next-line @typescript-eslint/no-non-null-assertion -- the loop runs while index < length, where codePointAt always returns a number
    const codePoint = value.codePointAt(index)!;
    const character = String.fromCodePoint(codePoint);
    const charLength =
      codePoint > MAX_BMP_CODE_POINT ? SURROGATE_PAIR_LENGTH : 1;

    if (UNICODE_ALPHANUMERIC_REGEX.test(character)) {
      output[outIndex++] = shouldCapitalizeNext
        ? character.toUpperCase()
        : character.toLowerCase();
      shouldCapitalizeNext = false;
      hasStarted = true;
    } else {
      shouldCapitalizeNext = hasStarted;
    }
    index += charLength;
  }

  output.length = outIndex; // trim the output array to the actual length
  return output.join('');
}
