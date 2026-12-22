import { MAX_ASCII_CODE_POINT } from './code-points';

/**
 * The chosen regex without the `typeof` check — the previous implementation,
 * which took a `string`, with only its parameter widened. Disqualified, not
 * merely slower: `RegExp#test` converts its argument to a string, so `null`,
 * `undefined`, `42`, and `{}` are tested as `'null'`, `'undefined'`, `'42'`,
 * and `'[object Object]'`, and pass. `String(value)` spells out the conversion
 * `test` performs implicitly.
 */
export function isAsciiStringCoercing(value: unknown): boolean {
  // eslint-disable-next-line @typescript-eslint/no-base-to-string -- the coercion that disqualifies this rejected alternative; see the comment above
  return /^\p{ASCII}*$/u.test(String(value));
}

/**
 * Code-point iteration (`Array.from`) then `every`. Correct, but allocates an
 * array of one-character strings plus a closure per call — ~7x slower.
 */
/* eslint-disable unicorn/prefer-code-point, unicorn/prefer-spread -- a rejected alternative, kept as benchmarked; see is-ascii-string.bench.ts */
export function isAsciiStringEvery(value: unknown): boolean {
  return (
    typeof value === 'string' &&
    Array.from(value).every(
      (char) => char.charCodeAt(0) <= MAX_ASCII_CODE_POINT,
    )
  );
}
/* eslint-enable unicorn/prefer-code-point, unicorn/prefer-spread -- the rejected alternative ends here */

/**
 * The hand-rolled loop — the shape camelCase and snakeCase chose. Correct and
 * bails on the first non-ASCII code unit, but ~1.5x slower than the regex on
 * the corpus: V8's regex engine scans ASCII faster than per-character
 * `charCodeAt`.
 */
export function isAsciiStringForLoop(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  for (let index = 0; index < value.length; index++) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see is-ascii-string.bench.ts
    if (value.charCodeAt(index) > MAX_ASCII_CODE_POINT) {
      return false;
    }
  }
  return true;
}

/**
 * The loop with `value.length` hoisted into a local. Indistinguishable from the
 * `for` form in the benchmark — V8 already treats string length as immutable,
 * so caching it buys nothing.
 */
export function isAsciiStringWhileCachedLength(value: unknown): boolean {
  if (typeof value !== 'string') {
    return false;
  }
  const length = value.length;
  let index = 0;
  while (index < length) {
    // eslint-disable-next-line unicorn/prefer-code-point -- a rejected alternative, kept as benchmarked; see is-ascii-string.bench.ts
    if (value.charCodeAt(index) > MAX_ASCII_CODE_POINT) {
      return false;
    }
    index++;
  }
  return true;
}
