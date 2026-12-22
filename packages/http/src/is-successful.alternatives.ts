// Rejected isSuccessful implementations, kept runnable so the benchmark can
// substantiate the claims in `is-successful.md` and the parity test can prove
// which ones are correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation lives in `is-successful.ts` and
// is the single source of truth; these exist only for comparison. The other
// four class predicates have its shape, so these stand for theirs too.

import {
  CODES_PER_CLASS,
  FIRST_SUCCESSFUL,
  LAST_SUCCESSFUL,
  SUCCESSFUL,
} from './status-classes';

/**
 * The integer check as a bitwise OR: `status | 0` is `status` cut to a 32-bit
 * integer, so it equals `status` only for an integer in that range. The same
 * answer as the chosen implementation for every number (an integer outside the
 * 32-bit range is outside the class too). Rejected: the `|` converts a
 * non-number from untyped code, running an object's `valueOf`, before the
 * comparison rejects it.
 */
export function isSuccessfulBitwiseOr(status: number): boolean {
  return (
    // eslint-disable-next-line unicorn/prefer-math-trunc -- a rejected alternative, kept as benchmarked; see is-successful.bench.ts
    (status | 0) === status &&
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL
  );
}

/**
 * The class as RFC 9110 defines it, by first digit, after the same integer
 * check: a division and a truncation where the chosen implementation makes two
 * comparisons. The same answer for every number.
 */
export function isSuccessfulFirstDigit(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    Math.trunc(status / CODES_PER_CLASS) === SUCCESSFUL
  );
}

/**
 * With `Number.isInteger` in place of `Number.isSafeInteger`. The same answer for
 * every number: an integer too large to be safe is outside the class either
 * way. The unicorn lint rules prefer the safe-integer form, so this one
 * carries a disable comment.
 */
export function isSuccessfulIsInteger(status: number): boolean {
  return (
    // eslint-disable-next-line unicorn/prefer-number-is-safe-integer -- a rejected alternative, kept as benchmarked; see is-successful.bench.ts
    Number.isInteger(status) &&
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL
  );
}

/**
 * The comparisons first, the integer check last. The same answer for every
 * number, and most statuses fall outside any one class, so most calls skip the
 * integer check. Rejected: a non-number from untyped code reaches the
 * comparisons, which convert it, running an object's `valueOf`, before the
 * integer check rejects it.
 */
export function isSuccessfulRangeFirst(status: number): boolean {
  return (
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL &&
    Number.isSafeInteger(status)
  );
}

/**
 * The comparisons alone, with no integer check. Disqualified: it accepts a
 * fraction inside the range, such as 250.5, which is not a status code; and
 * from untyped code, the string `'250'`. `is-successful.alternatives.test.ts`
 * proves the divergence. Kept to show what the integer check costs.
 */
export function isSuccessfulRangeOnly(status: number): boolean {
  return status >= FIRST_SUCCESSFUL && status <= LAST_SUCCESSFUL;
}

/**
 * The first digit, as RFC 9110 defines a status class, with no integer check.
 * Disqualified as `isSuccessfulRangeOnly` is: a fraction such as 250.5
 * truncates into the class (`Math.trunc(2.505)` is 2). Kept to show that the
 * most direct reading of the definition is neither correct nor faster.
 */
export function isSuccessfulTruncated(status: number): boolean {
  return Math.trunc(status / CODES_PER_CLASS) === SUCCESSFUL;
}

/**
 * A `typeof` guard, then the comparisons, then the integer check. As safe as
 * the chosen implementation, since a non-number never reaches a comparison,
 * and like `isSuccessfulRangeFirst`, most calls skip the integer check.
 */
export function isSuccessfulTypeofFirst(status: number): boolean {
  return (
    typeof status === 'number' &&
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL &&
    Number.isSafeInteger(status)
  );
}
