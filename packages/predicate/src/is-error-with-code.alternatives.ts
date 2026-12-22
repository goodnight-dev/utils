// Rejected isErrorWithCode implementations, kept runnable so the benchmark can
// substantiate the claims in `is-error-with-code.md` and the parity test can
// show which ones are correct. Repo-only: never re-exported from the barrel,
// never shipped in `dist`. The chosen implementation lives in
// `is-error-with-code.ts` and is the single source of truth; these exist only
// for comparison.
//
// Each one tells an error by its own check, then reads the code as the chosen
// form does, written out in each so that every check is called from a call site
// of its own, as the chosen form's is.

// `Error.isError` is newer than the package's ES2023 types, so the alternatives
// that call it look for it, as the chosen form does.
function hasIsError(errorConstructor: unknown): errorConstructor is {
  readonly isError: (value: unknown) => value is Error;
} {
  return (
    typeof errorConstructor === 'function' &&
    'isError' in errorConstructor &&
    typeof errorConstructor.isError === 'function'
  );
}

// The `Object.prototype.toString` tag: `Error` for every error whose class does
// not set a `Symbol.toStringTag` of its own, and for any object that sets it to
// `Error`.
function isTaggedError(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return Object.prototype.toString.call(value) === '[object Error]';
}

// The chosen form's check, looked for once, as the module loads.
const isErrorLookedUpAtLoad: (
  value: unknown,
) => value is Error & { readonly code?: unknown } = hasIsError(Error)
  ? Error.isError
  : isTaggedError;

/**
 * `Error.isError`, or the tag where the runtime has no `Error.isError`, looked
 * for once, as the module loads, not on each call. Correct: it answers as the
 * chosen form does, and ran about 2% faster. Rejected: it misses an
 * `Error.isError` installed after the module loads, its fallback can be tested
 * only by loading the module again, and it computes a value at the module's top
 * level, which CONTRIBUTING (section 4) asks a shipped module not to do; see
 * `is-error-with-code.md`.
 */
export function isErrorWithCodeAtLoad(value: unknown, code?: string): boolean {
  if (!isErrorLookedUpAtLoad(value)) {
    return false;
  }

  const { code: carried } = value;
  return (
    typeof carried === 'string' && (code === undefined || carried === code)
  );
}

/**
 * The `in` operator, which narrows an `Error` to one with a `code` before the
 * code is read, where the chosen form's guard leaves the code `unknown` and reads
 * it once. Correct, and about 1.18 times as slow: `in` looks the code up, and it
 * is read again to test it and again to compare it.
 */
export function isErrorWithCodeIn(value: unknown, code?: string): boolean {
  return (
    isBuiltInError(value) &&
    'code' in value &&
    typeof value.code === 'string' &&
    (code === undefined || value.code === code)
  );
}

/**
 * `instanceof Error`, the check usually written. Disqualified: an error from
 * another realm (a `vm` context, an iframe) is not an instance of this realm's
 * `Error`, so it fails, and an object made from `Error.prototype` alone passes,
 * though no error is behind it. The parity test shows the divergence.
 */
export function isErrorWithCodeInstanceof(
  value: unknown,
  code?: string,
): boolean {
  if (!isErrorInstance(value)) {
    return false;
  }

  const { code: carried } = value;
  return (
    typeof carried === 'string' && (code === undefined || carried === code)
  );
}

/**
 * Duck typing: any object with a string `name` and a string `message`.
 * Disqualified: a plain object shaped like an error passes, such as an error
 * body parsed from JSON, which carries a code but was never thrown. The parity
 * test shows the divergence.
 */
export function isErrorWithCodeShape(value: unknown, code?: string): boolean {
  if (!isErrorShaped(value)) {
    return false;
  }

  const { code: carried } = value;
  return (
    typeof carried === 'string' && (code === undefined || carried === code)
  );
}

/**
 * The `Object.prototype.toString` tag alone, which every runtime has.
 * Disqualified: an error whose class sets a `Symbol.toStringTag` of its own
 * fails, and an object that sets the tag to `Error` passes. The parity test
 * shows the divergence. The chosen form falls back to it only where the runtime
 * has no `Error.isError`.
 */
export function isErrorWithCodeTag(value: unknown, code?: string): boolean {
  if (!isTaggedError(value)) {
    return false;
  }

  const { code: carried } = value;
  return (
    typeof carried === 'string' && (code === undefined || carried === code)
  );
}

// The chosen form's check, narrowing to `Error` alone, as `in` needs.
function isBuiltInError(value: unknown): value is Error {
  return hasIsError(Error) ? Error.isError(value) : isTaggedError(value);
}

function isErrorInstance(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return value instanceof Error;
}

function isErrorShaped(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  );
}
