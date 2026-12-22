// The bounds of the five status classes, named so a range check reads as the
// class it tests rather than as numbers to look up. A status code is a
// three-digit integer, and its first digit is its class (RFC 9110, section 15),
// so each bound is written as that derivation.
//
// Repo-only, like `code-points.ts` in the string package: never re-exported
// from the barrel. tsdown inlines every import from this module, so the shipped
// predicates compare against literals, and `pnpm bench` inlines them the same
// way (scripts/bench-resolve-hook.ts). Keep it to `const` numbers, exported
// where another module imports them. See docs/adr/0004-named-constants.md.

/** How many codes a class spans: the class is the code's hundreds digit. */
export const CODES_PER_CLASS = 100;

/** The first digit of a 1xx (Informational) status code. */
const INFORMATIONAL = 1;

/** The first digit of a 2xx (Successful) status code. */
export const SUCCESSFUL = 2;

/** The first digit of a 3xx (Redirection) status code. */
const REDIRECTION = 3;

/** The first digit of a 4xx (Client Error) status code. */
const CLIENT_ERROR = 4;

/** The first digit of a 5xx (Server Error) status code. */
const SERVER_ERROR = 5;

/** The first 1xx (Informational) code, 100. */
export const FIRST_INFORMATIONAL: number = INFORMATIONAL * CODES_PER_CLASS;

/** The last 1xx (Informational) code, 199. */
export const LAST_INFORMATIONAL: number =
  FIRST_INFORMATIONAL + CODES_PER_CLASS - 1;

/** The first 2xx (Successful) code, 200. */
export const FIRST_SUCCESSFUL: number = SUCCESSFUL * CODES_PER_CLASS;

/** The last 2xx (Successful) code, 299. */
export const LAST_SUCCESSFUL: number = FIRST_SUCCESSFUL + CODES_PER_CLASS - 1;

/** The first 3xx (Redirection) code, 300. */
export const FIRST_REDIRECTION: number = REDIRECTION * CODES_PER_CLASS;

/** The last 3xx (Redirection) code, 399. */
export const LAST_REDIRECTION: number = FIRST_REDIRECTION + CODES_PER_CLASS - 1;

/** The first 4xx (Client Error) code, 400. */
export const FIRST_CLIENT_ERROR: number = CLIENT_ERROR * CODES_PER_CLASS;

/** The last 4xx (Client Error) code, 499. */
export const LAST_CLIENT_ERROR: number =
  FIRST_CLIENT_ERROR + CODES_PER_CLASS - 1;

/** The first 5xx (Server Error) code, 500. */
export const FIRST_SERVER_ERROR: number = SERVER_ERROR * CODES_PER_CLASS;

/** The last 5xx (Server Error) code, 599. */
export const LAST_SERVER_ERROR: number =
  FIRST_SERVER_ERROR + CODES_PER_CLASS - 1;
