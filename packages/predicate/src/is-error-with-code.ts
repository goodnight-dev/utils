/**
 * Test whether a value is an error that carries a string `code`, as a
 * runtime's errors do (`'ENOENT'`, `'ERR_INVALID_ARG_TYPE'`), and, given a
 * code, whether it carries that one. A caught value is `unknown`, so this tells
 * one error from another without a cast.
 *
 * An error is what `Error.isError` reports one to be: an object made by `Error`
 * or one of its subclasses, in this realm or another (a `vm` context, an
 * iframe), though `instanceof Error` misses an error from another realm. Where
 * the runtime has no `Error.isError`, an object whose `Object.prototype.toString`
 * tag is `Error` passes instead.
 *
 * @param value - The value to test.
 * @param code - The code the error must carry. Without it, any string code
 * passes, so a caller can test the narrowed value's code itself, for a family of
 * codes such as `ERR_PARSE_ARGS_`.
 * @returns `true` when `value` is an error whose `code` is a string, and, when
 * `code` is given, that string; `false` otherwise. As a type guard, a `true`
 * result narrows `value` to `Error & { readonly code: string }`.
 *
 * @example
 * ```ts
 * try {
 *   return readFileSync(file, 'utf8');
 * } catch (error) {
 *   if (isErrorWithCode(error, 'ENOENT')) {
 *     return undefined;
 *   }
 *   throw error;
 * }
 *
 * isErrorWithCode(new Error('boom')) // => false: no code
 * isErrorWithCode({ code: 'ENOENT' }) // => false: not an error
 * ```
 */
export function isErrorWithCode(
  value: unknown,
  code?: string,
): value is Error & {
  /** The code the error carries, such as `'ENOENT'`. */
  readonly code: string;
} {
  if (!isError(value)) {
    return false;
  }

  // Read once, so a getter's answer is the one tested and compared. Reading it
  // through `in`, as TypeScript narrows an `Error`, ran about 1.18 times as
  // slow: see Benchmarks in is-error-with-code.md.
  const { code: carried } = value;
  return (
    typeof carried === 'string' && (code === undefined || carried === code)
  );
}

// `Error.isError` is newer than this package's ES2023 types, and a runtime may
// not have it, so each call looks for it. Looking once, at load, ran about 2%
// faster, but it would miss an `Error.isError` installed after the module
// loads, and compute a value at the module's top level: see
// is-error-with-code.md.
function hasIsError(errorConstructor: unknown): errorConstructor is {
  readonly isError: (value: unknown) => value is Error;
} {
  return (
    typeof errorConstructor === 'function' &&
    'isError' in errorConstructor &&
    typeof errorConstructor.isError === 'function'
  );
}

// An error from any realm, as `Error.isError` tells one, or by its tag where the
// runtime has no `Error.isError`. The type leaves the code it may carry
// `unknown`, true of any object, so `isErrorWithCode` reads it without a cast.
function isError(value: unknown): value is Error & { readonly code?: unknown } {
  return hasIsError(Error)
    ? Error.isError(value)
    : Object.prototype.toString.call(value) === '[object Error]';
}
