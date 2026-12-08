// Rejected isDefined implementations, kept runnable so the benchmark can
// substantiate the claims in `is-defined.md` and the parity test can prove which
// ones are actually correct. Repo-only: never re-exported from the barrel,
// never shipped in `dist`. The chosen implementation lives in `is-defined.ts`
// and is the single source of truth; these exist only for comparison.

/**
 * The `!= null` idiom: one loose comparison that matches both `undefined` and
 * `null`. Agrees with the chosen implementation on every value Node can
 * produce, so it passes the parity test. Rejected on correctness at the edge
 * Node cannot reach: in a browser, `document.all == null` is `true`, so this
 * reports `document.all` as undefined even though its type is non-nullable.
 * Also banned outright by the repo's `eqeqeq` rule, which is why it carries a
 * disable comment. Kept as the benchmarked baseline for the "one comparison is
 * faster" intuition.
 */
export function isDefinedLooseEquality(value: unknown): boolean {
  // eslint-disable-next-line eqeqeq, unicorn/no-null -- the rejected idiom under comparison
  return value != null;
}

/**
 * A truthiness check, the behavior of the common `array.filter(Boolean)`.
 * Disqualified: it drops every falsy value that is still defined — `0`, `-0`,
 * `NaN`, `0n`, `''`, and `false` — so it answers "is this truthy?", not "is
 * this defined?". `is-defined.alternatives.test.ts` proves the divergence on
 * `0`. Kept as a cautionary example, never a candidate.
 */
// eslint-disable-next-line unicorn/prefer-native-coercion-functions -- a rejected alternative, kept as written for its parity test
export function isDefinedTruthy(value: unknown): boolean {
  return Boolean(value);
}

/**
 * The `typeof` form, from when the global `undefined` was writable (before
 * ES5) and comparing against it was unsafe. Agrees with the chosen
 * implementation across the corpus. Rejected: the hazard it guards against is
 * gone, it shares the `document.all` blind spot (`typeof document.all` is
 * `'undefined'`), and it does more work per call — a type tag lookup and a
 * string comparison where a strict identity check suffices.
 */
export function isDefinedTypeof(value: unknown): boolean {
  // eslint-disable-next-line unicorn/no-typeof-undefined -- a rejected alternative, kept as benchmarked; see is-defined.bench.ts
  return typeof value !== 'undefined' && value !== null;
}
