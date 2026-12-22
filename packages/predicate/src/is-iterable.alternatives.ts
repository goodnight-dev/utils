// Rejected isIterable implementations, kept runnable so the benchmark can
// substantiate the claim in `is-iterable.md` and the parity test can prove
// which ones are actually correct. Repo-only: never re-exported from the
// barrel, never shipped in `dist`. The chosen implementation lives in
// `is-iterable.ts` and is the single source of truth; these exist only for
// comparison.

/** The shape a value is read through; every member is optional. */
interface IteratorMember {
  readonly [Symbol.iterator]?: unknown;
}

/**
 * Read the member straight off any value that is not `null` or `undefined`,
 * primitives included: the chosen implementation until the benchmark was split
 * by kind, then written with a type assertion. Correct, and the shortest form,
 * but V8 reads a symbol off a primitive at a little over half the speed of
 * reading it off the primitive's wrapper. Rejected on the benchmark in
 * `is-iterable.md`.
 */
export function isIterableDirectRead(value: unknown): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  const members: IteratorMember = value;
  return typeof members[Symbol.iterator] === 'function';
}

/**
 * Coerce the value to an object with `Object(...)`, then test membership with
 * the `in` operator. Correct: `Object('hello')` is a `String` wrapper that
 * carries `Symbol.iterator`, while `Object(null)` and `Object(undefined)`
 * become a fresh `{}` that does not — so it agrees with the chosen
 * implementation across the whole corpus. Rejected on cost: it calls `Object`
 * for every value, where the chosen implementation reads an object as it is,
 * and `in` on a primitive's wrapper is slower than the chosen read off it; see
 * the benchmark in `is-iterable.md`.
 */
export function isIterableObjectCoerce(value: unknown): boolean {
  // eslint-disable-next-line unicorn/new-for-builtins, unicorn/no-computed-property-existence-check -- a rejected alternative, kept as benchmarked; see is-iterable.bench.ts
  return Symbol.iterator in Object(value);
}

/**
 * The "obvious" guard: narrow to a non-null object first, then use `in`.
 * Disqualified — it silently drops strings (and any other iterable primitive)
 * because `typeof 'hello' === 'string'`, not `'object'`, even though a string
 * satisfies the iterable protocol. `is-iterable.alternatives.test.ts` proves
 * the divergence. Kept as a cautionary example, never a candidate.
 */
export function isIterableTypeofObject(value: unknown): boolean {
  return (
    // eslint-disable-next-line unicorn/no-computed-property-existence-check -- a rejected alternative, kept as written for its parity test
    typeof value === 'object' && value !== null && Symbol.iterator in value
  );
}
