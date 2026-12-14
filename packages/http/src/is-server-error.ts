import { FIRST_SERVER_ERROR, LAST_SERVER_ERROR } from './status-classes';

/**
 * Test whether a status code is in the 5xx (Server Error) class: the server
 * knows it has failed, or cannot carry out the request (RFC 9110, section
 * 15.6). A code that no RFC registers still has a class, its first digit, and
 * RFC 9110 tells a client to treat a code it does not recognize by its class,
 * so 599 is a server error.
 *
 * @param status - The status code to test, such as a fetch `Response`'s
 * `status` or a Node response's `statusCode`.
 * @returns `true` for an integer from 500 to 599; `false` for any other value,
 * including 600 and above, a fraction such as 550.5, `NaN`, and (from untyped
 * code) a value that is not a number, which it never converts.
 *
 * @example
 * ```ts
 * isServerError(HttpStatus.SERVICE_UNAVAILABLE) // => true
 * isServerError(599) // => true: no RFC registers it, but it is 5xx
 * isServerError(600) // => false: outside the valid range, 100 to 599
 * ```
 */
export function isServerError(status: number): boolean {
  // The integer check first, as in `isSuccessful`; see is-successful.md.
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_SERVER_ERROR &&
    status <= LAST_SERVER_ERROR
  );
}
