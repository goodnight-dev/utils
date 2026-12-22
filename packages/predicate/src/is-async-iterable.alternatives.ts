// Rejected isAsyncIterable implementations, kept runnable so the benchmark can
// substantiate the claims in `is-async-iterable.md` and the parity test can
// show which ones are correct. Repo-only: never re-exported from the barrel,
// never shipped in `dist`. The chosen implementation lives in
// `is-async-iterable.ts` and is the single source of truth; these exist only
// for comparison.

/** The shape a value is read through; every member is optional. */
interface AsyncIteratorMember {
  readonly [Symbol.asyncIterator]?: unknown;
}

/**
 * Read the member straight off any value that is not `null` or `undefined`,
 * primitives included. Correct, and the shortest form, but V8 reads a symbol
 * off a primitive at about half the speed of reading it off the primitive's
 * wrapper, and slower still once the call site has seen values of many shapes,
 * as a guard over `unknown` does. Rejected on the benchmark in
 * `is-async-iterable.md`.
 */
export function isAsyncIterableDirectRead(value: unknown): boolean {
  if (value === null || value === undefined) {
    return false;
  }
  const members: AsyncIteratorMember = value;
  return typeof members[Symbol.asyncIterator] === 'function';
}

/**
 * Coerce every value to an object with `Object(...)`, then read the member off
 * it. Correct: `Object('hello')` is a `String` wrapper, and `Object(null)` and
 * `Object(undefined)` become a fresh `{}`, so it needs no guard. Rejected
 * because the call costs more than it saves on an object, and `null` and
 * `undefined` each allocate an object to say no; see the benchmark in
 * `is-async-iterable.md`.
 */
export function isAsyncIterableObjectCoerce(value: unknown): boolean {
  // eslint-disable-next-line unicorn/new-for-builtins, @typescript-eslint/no-unsafe-member-access -- a rejected alternative, kept as benchmarked; see is-async-iterable.bench.ts
  return typeof Object(value)[Symbol.asyncIterator] === 'function';
}

/**
 * Read objects and functions, and answer `false` for every primitive without a
 * read. The fastest form, and right for every built-in value, since no
 * primitive's prototype has the method. Disqualified all the same: a method
 * added to a built-in prototype, as a polyfill might, makes the primitive async
 * iterable to `for await`, and this form still says `false`.
 * `is-async-iterable.alternatives.test.ts` shows the divergence.
 */
export function isAsyncIterableObjectsOnly(value: unknown): boolean {
  if (
    typeof value !== 'function' &&
    (typeof value !== 'object' || value === null)
  ) {
    return false;
  }
  const target: object = value;
  const members: AsyncIteratorMember = target;
  return typeof members[Symbol.asyncIterator] === 'function';
}

/**
 * Narrow to a non-null object, then test the member with `in`: no type
 * assertion and no wrapper. Disqualified: a function that carries the method is
 * async iterable, and `for await` drives it, but `typeof` calls it a
 * `'function'`, not an `'object'`. `is-async-iterable.alternatives.test.ts`
 * shows the divergence. Kept as a cautionary example, never a candidate.
 */
export function isAsyncIterableTypeofObject(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    // eslint-disable-next-line unicorn/no-computed-property-existence-check -- a rejected alternative, kept as written for its parity test
    Symbol.asyncIterator in value &&
    typeof value[Symbol.asyncIterator] === 'function'
  );
}
