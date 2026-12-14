import { FIRST_REDIRECTION, LAST_REDIRECTION } from './status-classes';

/**
 * Test whether a status code is in the 3xx (Redirection) class: the client
 * must take further action to complete the request (RFC 9110, section 15.4).
 * That includes 304 Not Modified, which sends the client to its cache rather
 * than to another URL. A code that no RFC registers still has a class, its
 * first digit, and RFC 9110 tells a client to treat a code it does not
 * recognize by its class, so 399 is a redirection.
 *
 * @param status - The status code to test, such as a fetch `Response`'s
 * `status` (with `redirect: 'manual'`, a browser reports an opaque redirect as
 * 0) or a Node response's `statusCode`.
 * @returns `true` for an integer from 300 to 399; `false` for any other value,
 * including a fraction such as 350.5, `NaN`, and (from untyped code) a value
 * that is not a number, which it never converts.
 *
 * @example
 * ```ts
 * isRedirection(HttpStatus.FOUND) // => true
 * isRedirection(HttpStatus.NOT_MODIFIED) // => true: 3xx, but nothing to follow
 * isRedirection(HttpStatus.OK) // => false: 200 is 2xx
 * ```
 */
export function isRedirection(status: number): boolean {
  // The integer check first, as in `isSuccessful`; see is-successful.md.
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_REDIRECTION &&
    status <= LAST_REDIRECTION
  );
}
