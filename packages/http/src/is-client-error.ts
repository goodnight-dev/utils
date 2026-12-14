import { FIRST_CLIENT_ERROR, LAST_CLIENT_ERROR } from './status-classes';

/**
 * Test whether a status code is in the 4xx (Client Error) class: the server
 * holds the client responsible for the failure (RFC 9110, section 15.5). A
 * code that no RFC registers still has a class, its first digit, and RFC 9110
 * tells a client to treat a code it does not recognize by its class, so 499 is
 * a client error.
 *
 * @param status - The status code to test, such as a fetch `Response`'s
 * `status` or a Node response's `statusCode`.
 * @returns `true` for an integer from 400 to 499; `false` for any other value,
 * including a fraction such as 450.5, `NaN`, and (from untyped code) a value
 * that is not a number, which it never converts.
 *
 * @example
 * ```ts
 * isClientError(HttpStatus.NOT_FOUND) // => true
 * isClientError(451) // => true: Unavailable For Legal Reasons (RFC 7725)
 * isClientError(HttpStatus.INTERNAL_SERVER_ERROR) // => false: 500 is 5xx
 * ```
 */
export function isClientError(status: number): boolean {
  // The integer check first, as in `isSuccessful`; see is-successful.md.
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_CLIENT_ERROR &&
    status <= LAST_CLIENT_ERROR
  );
}
