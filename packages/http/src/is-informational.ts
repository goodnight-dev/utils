import { FIRST_INFORMATIONAL, LAST_INFORMATIONAL } from './status-classes';

/**
 * Test whether a status code is in the 1xx (Informational) class: an interim
 * response, sent before the final one to report on the connection or the
 * request's progress (RFC 9110, section 15.2). A code that no RFC registers
 * still has a class, its first digit, and RFC 9110 tells a client to treat a
 * code it does not recognize by its class, so 199 is informational.
 *
 * @param status - The status code to test, such as the `statusCode` of a Node
 * `'information'` event.
 * @returns `true` for an integer from 100 to 199; `false` for any other value,
 * including a fraction such as 150.5, `NaN`, and (from untyped code) a value
 * that is not a number, which it never converts.
 *
 * @example
 * ```ts
 * isInformational(HttpStatus.CONTINUE) // => true
 * isInformational(103) // => true: Early Hints (RFC 8297), not in HttpStatus
 * isInformational(HttpStatus.OK) // => false: 200 is 2xx
 * ```
 */
export function isInformational(status: number): boolean {
  // The integer check first, as in `isSuccessful`; see is-successful.md.
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_INFORMATIONAL &&
    status <= LAST_INFORMATIONAL
  );
}
