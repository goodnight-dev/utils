// Rejected isArrayOf implementations, kept runnable so the benchmark can
// substantiate the claims in `is-array-of.md` and the parity test can show which
// ones are correct. Repo-only: never re-exported from the barrel, never shipped
// in `dist`. The chosen implementation lives in `is-array-of.ts` and is the
// single source of truth; these exist only for comparison.

/** A check an element must pass. */
type ItemCheck = (item: unknown) => boolean;

/**
 * `every`, the usual check written by hand. Disqualified: `every` skips the
 * holes of a sparse array, so `[, 'a']` passes as an array of strings though
 * its first element reads as `undefined`. The parity test shows the divergence.
 */
export function isArrayOfEvery(value: unknown, isItem: ItemCheck): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = value;
  return items.every((item) => isItem(item));
}

/**
 * A `for...of` loop that returns at the first element that fails. Correct: the
 * array iterator reads a hole as `undefined`. The form the lint rules ask for,
 * and about 5% slower than `findIndex` over the corpus; see the benchmark in
 * `is-array-of.md`.
 */
export function isArrayOfForOf(value: unknown, isItem: ItemCheck): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = value;
  for (const item of items) {
    if (!isItem(item)) {
      return false;
    }
  }
  return true;
}

/**
 * An index loop. Correct: it reads a hole as `undefined`. As fast as `for...of`
 * and slower than `findIndex`; see the benchmark in `is-array-of.md`.
 */
export function isArrayOfIndexLoop(value: unknown, isItem: ItemCheck): boolean {
  if (!Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = value;
  // eslint-disable-next-line @typescript-eslint/prefer-for-of, unicorn/no-for-loop -- a rejected alternative, kept as benchmarked; see is-array-of.bench.ts
  for (let index = 0; index < items.length; index++) {
    if (!isItem(items[index])) {
      return false;
    }
  }
  return true;
}
