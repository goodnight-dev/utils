// Input corpora for the `http` package's tests, parity checks, and benchmarks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`.
//
// The numbers are written out here rather than taken from `status-classes.ts`,
// so the tests hold the predicates' bounds to a second, independent statement
// of RFC 9110's classes, not to themselves.

import { HttpStatus } from './http-status';

/**
 * The status of a fetch `Response` that has none to read: a network error, or
 * an opaque response.
 */
export const NO_STATUS = 0;

/** The integer below 100, the first valid status code. */
export const BELOW_VALID_STATUS = 99;

/** The last 1xx code, which no RFC registers. */
export const LAST_1XX = 199;

/** The last 2xx code, which no RFC registers. */
export const LAST_2XX = 299;

/** The last 3xx code, which no RFC registers. */
export const LAST_3XX = 399;

/** The last 4xx code, which no RFC registers. */
export const LAST_4XX = 499;

/** The last 5xx code, which no RFC registers. */
export const LAST_5XX = 599;

/**
 * The integer above 599, the last valid status code: RFC 9110 calls a code
 * outside 100 to 599 invalid.
 */
export const ABOVE_VALID_STATUS = 600;

/** A number inside the 2xx range that is not a status code: not an integer. */
export const FRACTIONAL_STATUS = 250.5;

// Each class's codes: every code `HttpStatus` names in it, and the class's last
// code, which no RFC registers. The first code of each class is a registered
// one (100, 200, 300, 400, 500), so the two ends of every range are here.

/** The 1xx (Informational) codes. */
export const INFORMATIONAL_CODES: readonly number[] = [
  HttpStatus.CONTINUE,
  HttpStatus.SWITCHING_PROTOCOLS,
  LAST_1XX,
];

/** The 2xx (Successful) codes. */
export const SUCCESSFUL_CODES: readonly number[] = [
  HttpStatus.OK,
  HttpStatus.CREATED,
  HttpStatus.ACCEPTED,
  HttpStatus.NON_AUTHORITATIVE_INFORMATION,
  HttpStatus.NO_CONTENT,
  HttpStatus.RESET_CONTENT,
  HttpStatus.PARTIAL_CONTENT,
  LAST_2XX,
];

/** The 3xx (Redirection) codes. */
export const REDIRECTION_CODES: readonly number[] = [
  HttpStatus.MULTIPLE_CHOICES,
  HttpStatus.MOVED_PERMANENTLY,
  HttpStatus.FOUND,
  HttpStatus.SEE_OTHER,
  HttpStatus.NOT_MODIFIED,
  HttpStatus.TEMPORARY_REDIRECT,
  HttpStatus.PERMANENT_REDIRECT,
  LAST_3XX,
];

/** The 4xx (Client Error) codes. */
export const CLIENT_ERROR_CODES: readonly number[] = [
  HttpStatus.BAD_REQUEST,
  HttpStatus.UNAUTHORIZED,
  HttpStatus.PAYMENT_REQUIRED,
  HttpStatus.FORBIDDEN,
  HttpStatus.NOT_FOUND,
  HttpStatus.METHOD_NOT_ALLOWED,
  HttpStatus.NOT_ACCEPTABLE,
  HttpStatus.PROXY_AUTHENTICATION_REQUIRED,
  HttpStatus.REQUEST_TIMEOUT,
  HttpStatus.CONFLICT,
  HttpStatus.GONE,
  HttpStatus.LENGTH_REQUIRED,
  HttpStatus.PRECONDITION_FAILED,
  HttpStatus.CONTENT_TOO_LARGE,
  HttpStatus.URI_TOO_LONG,
  HttpStatus.UNSUPPORTED_MEDIA_TYPE,
  HttpStatus.RANGE_NOT_SATISFIABLE,
  HttpStatus.EXPECTATION_FAILED,
  HttpStatus.MISDIRECTED_REQUEST,
  HttpStatus.UNPROCESSABLE_CONTENT,
  HttpStatus.UPGRADE_REQUIRED,
  HttpStatus.PRECONDITION_REQUIRED,
  HttpStatus.TOO_MANY_REQUESTS,
  HttpStatus.REQUEST_HEADER_FIELDS_TOO_LARGE,
  LAST_4XX,
];

/** The 5xx (Server Error) codes. */
export const SERVER_ERROR_CODES: readonly number[] = [
  HttpStatus.INTERNAL_SERVER_ERROR,
  HttpStatus.NOT_IMPLEMENTED,
  HttpStatus.BAD_GATEWAY,
  HttpStatus.SERVICE_UNAVAILABLE,
  HttpStatus.GATEWAY_TIMEOUT,
  HttpStatus.HTTP_VERSION_NOT_SUPPORTED,
  HttpStatus.NETWORK_AUTHENTICATION_REQUIRED,
  LAST_5XX,
];

/** Integers in no class: outside the valid range, 100 to 599. */
export const UNCLASSED_INTEGERS: readonly number[] = [
  NO_STATUS,
  BELOW_VALID_STATUS,
  ABOVE_VALID_STATUS,
  -HttpStatus.OK,
];

/** Numbers that are not integers, so not status codes, and in no class. */
export const NOT_INTEGERS: readonly number[] = [
  FRACTIONAL_STATUS,
  NaN,
  Infinity,
  -Infinity,
];

/**
 * The benchmark's workload: every code in every class, and the integers in
 * none. All integers, as a response's status is, so a benchmark measures the
 * case a predicate meets in use.
 */
export const HTTP_INPUTS: readonly number[] = [
  ...INFORMATIONAL_CODES,
  ...SUCCESSFUL_CODES,
  ...REDIRECTION_CODES,
  ...CLIENT_ERROR_CODES,
  ...SERVER_ERROR_CODES,
  ...UNCLASSED_INTEGERS,
];

/**
 * The parity tests' corpus: the benchmark's workload and the numbers that are
 * not integers, which tell a candidate with an integer check from one without.
 */
export const PARITY_INPUTS: readonly number[] = [
  ...HTTP_INPUTS,
  ...NOT_INTEGERS,
];
