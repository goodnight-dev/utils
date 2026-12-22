// Rejected isRecordOf implementations, kept runnable so the benchmark can
// substantiate the claims in `is-record-of.md` and the parity test can show
// which ones are correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation lives in `is-record-of.ts` and is
// the single source of truth; these exist only for comparison.

import { isRecord } from './is-record';

/** A check a value must pass. */
type ValueCheck = (item: unknown) => boolean;

/**
 * `for...in` with `Object.hasOwn`, which builds no array of keys or values.
 * Correct: `for...in` also lists an inherited enumerable key, which
 * `Object.hasOwn` turns away. Slower still than `Object.keys`; see the
 * benchmark in `is-record-of.md`.
 */
export function isRecordOfForIn(value: unknown, isValue: ValueCheck): boolean {
  if (!isRecord(value)) {
    return false;
  }
  for (const key in value) {
    if (Object.hasOwn(value, key) && !isValue(value[key])) {
      return false;
    }
  }
  return true;
}

/**
 * `Object.keys` and a read under each key, in place of `Object.values`.
 * Correct: the keys are the same own enumerable string keys. Far slower over a
 * long record, whose values V8 then reads one key at a time; see the benchmark
 * in `is-record-of.md`.
 */
export function isRecordOfKeys(value: unknown, isValue: ValueCheck): boolean {
  if (!isRecord(value)) {
    return false;
  }
  // eslint-disable-next-line unicorn/prefer-object-iterable-methods -- a rejected alternative, kept as benchmarked; see is-record-of.bench.ts
  for (const key of Object.keys(value)) {
    if (!isValue(value[key])) {
      return false;
    }
  }
  return true;
}

/**
 * A looser object test in place of `isRecord`: any object that is not an
 * array. Disqualified: a `Map`, a `Date`, and an object with another prototype
 * pass when their own values do, though none is a plain object. The parity test
 * shows the divergence.
 */
export function isRecordOfLooseObject(
  value: unknown,
  isValue: ValueCheck,
): boolean {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = Object.values(value);
  for (const item of items) {
    if (!isValue(item)) {
      return false;
    }
  }
  return true;
}

/**
 * A `for...of` loop over `Object.values` that returns at the first value that
 * fails. Correct, and about 4% slower than `every` over the same array; see the
 * benchmark in `is-record-of.md`.
 */
export function isRecordOfValuesForOf(
  value: unknown,
  isValue: ValueCheck,
): boolean {
  if (!isRecord(value)) {
    return false;
  }
  for (const item of Object.values(value)) {
    if (!isValue(item)) {
      return false;
    }
  }
  return true;
}
