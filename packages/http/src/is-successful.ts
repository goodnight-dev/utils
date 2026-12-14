import { FIRST_SUCCESSFUL, LAST_SUCCESSFUL } from './status-classes';

/**
 * Test whether a status code is in the 2xx (Successful) class: the server
 * received, understood, and accepted the request (RFC 9110, section 15.3). A
 * code that no RFC registers still has a class, its first digit, and RFC 9110
 * tells a client to treat a code it does not recognize by its class, so 299 is
 * successful.
 *
 * @param status - The status code to test, such as a fetch `Response`'s
 * `status` or a Node response's `statusCode`.
 * @returns `true` for an integer from 200 to 299; `false` for any other value,
 * including a fraction such as 250.5, `NaN`, and (from untyped code) a value
 * that is not a number, which it never converts.
 *
 * @example
 * ```ts
 * isSuccessful(HttpStatus.NO_CONTENT) // => true
 * isSuccessful(299) // => true: no RFC registers it, but it is 2xx
 * isSuccessful(HttpStatus.NOT_MODIFIED) // => false: 304 is 3xx
 * isSuccessful(250.5) // => false: not a status code
 * ```
 */
export function isSuccessful(status: number): boolean {
  // The integer check comes first: a status code is an integer, and testing it
  // before the comparisons rejects a non-number from untyped code before a
  // comparison can convert it (and run an object's `valueOf`).
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL
  );
}
