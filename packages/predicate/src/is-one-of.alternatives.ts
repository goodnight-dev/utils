// Rejected isOneOf implementations, kept runnable so the benchmark can
// substantiate the claims in `is-one-of.md` and the parity test can show which
// ones are correct. Repo-only: never re-exported from the barrel, never shipped
// in `dist`. The chosen implementation lives in `is-one-of.ts` and is the
// single source of truth; these exist only for comparison.

/**
 * `indexOf`, which compares with `===`. Disqualified: `NaN === NaN` is false,
 * so an allowed `NaN` is never found. The parity test shows the divergence.
 */
export function isOneOfIndexOf(
  value: unknown,
  allowed: readonly unknown[],
): boolean {
  // eslint-disable-next-line @typescript-eslint/prefer-includes, unicorn/prefer-includes -- a rejected alternative, kept as benchmarked; see is-one-of.bench.ts
  return allowed.indexOf(value) !== -1;
}

/**
 * A loop that compares with `===` and treats two `NaN`s as equal, as
 * `includes` does inside. Correct.
 */
export function isOneOfLoop(
  value: unknown,
  allowed: readonly unknown[],
): boolean {
  const isNotANumber = Number.isNaN(value);
  for (const item of allowed) {
    if (item === value || (isNotANumber && Number.isNaN(item))) {
      return true;
    }
  }
  return false;
}

/**
 * `some` with `Object.is`. Disqualified: `Object.is(-0, 0)` is false, so `-0`
 * is not one of `[0]`, where `includes` says it is. The parity test shows the
 * divergence.
 */
export function isOneOfObjectIs(
  value: unknown,
  allowed: readonly unknown[],
): boolean {
  return allowed.some((item) => Object.is(item, value));
}

/**
 * A `Set` built from the list for each call, then `has`. Correct: a `Set`
 * compares as `includes` does. Building it walks the whole list, so it pays
 * only when the set is used more than once, which a single call never does.
 */
export function isOneOfSet(
  value: unknown,
  allowed: readonly unknown[],
): boolean {
  return new Set(allowed).has(value);
}
