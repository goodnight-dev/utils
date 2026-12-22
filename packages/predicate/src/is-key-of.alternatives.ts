// Rejected isKeyOf implementations, kept runnable so the benchmark can
// substantiate the claims in `is-key-of.md` and the parity test can show which
// ones are correct. Repo-only: never re-exported from the barrel, never shipped
// in `dist`. The chosen implementation lives in `is-key-of.ts` and is the
// single source of truth; these exist only for comparison.

/**
 * `Object.hasOwn`, the form `prefer-object-has-own` asks for. Correct: it
 * answers as `hasOwnProperty.call` does for an object and a string key. About
 * 1.26 times as slow; see the benchmark in `is-key-of.md`.
 */
export function isKeyOfHasOwn(value: unknown, object: object): boolean {
  return typeof value === 'string' && Object.hasOwn(object, value);
}

/**
 * The `in` operator. Disqualified: `in` also finds an inherited name, so
 * `'toString'` and `'constructor'` pass as keys of any plain object. The parity
 * test shows the divergence.
 */
export function isKeyOfIn(value: unknown, object: object): boolean {
  // eslint-disable-next-line unicorn/no-computed-property-existence-check -- a rejected alternative, kept as benchmarked; see is-key-of.bench.ts
  return typeof value === 'string' && value in object;
}

/**
 * `Object.keys` and `includes`. Disqualified: `Object.keys` lists only the
 * enumerable keys, so an own key defined as not enumerable fails, and it builds
 * the list of keys for every call. The parity test shows the divergence.
 */
export function isKeyOfKeys(value: unknown, object: object): boolean {
  return typeof value === 'string' && Object.keys(object).includes(value);
}
