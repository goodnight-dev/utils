const httpStatus = {
  /** 202 Accepted (RFC 9110, section 15.3.3). */
  ACCEPTED: 202,
  /** 502 Bad Gateway (RFC 9110, section 15.6.3). */
  BAD_GATEWAY: 502,
  /** 400 Bad Request (RFC 9110, section 15.5.1). */
  BAD_REQUEST: 400,
  /** 409 Conflict (RFC 9110, section 15.5.10). */
  CONFLICT: 409,
  /** 413 Content Too Large (RFC 9110, section 15.5.14). */
  CONTENT_TOO_LARGE: 413,
  /** 100 Continue (RFC 9110, section 15.2.1). */
  CONTINUE: 100,
  /** 201 Created (RFC 9110, section 15.3.2). */
  CREATED: 201,
  /** 417 Expectation Failed (RFC 9110, section 15.5.18). */
  EXPECTATION_FAILED: 417,
  /** 403 Forbidden (RFC 9110, section 15.5.4). */
  FORBIDDEN: 403,
  /** 302 Found (RFC 9110, section 15.4.3). */
  FOUND: 302,
  /** 504 Gateway Timeout (RFC 9110, section 15.6.5). */
  GATEWAY_TIMEOUT: 504,
  /** 410 Gone (RFC 9110, section 15.5.11). */
  GONE: 410,
  /** 505 HTTP Version Not Supported (RFC 9110, section 15.6.6). */
  HTTP_VERSION_NOT_SUPPORTED: 505,
  /** 500 Internal Server Error (RFC 9110, section 15.6.1). */
  INTERNAL_SERVER_ERROR: 500,
  /** 411 Length Required (RFC 9110, section 15.5.12). */
  LENGTH_REQUIRED: 411,
  /** 405 Method Not Allowed (RFC 9110, section 15.5.6). */
  METHOD_NOT_ALLOWED: 405,
  /** 421 Misdirected Request (RFC 9110, section 15.5.20). */
  MISDIRECTED_REQUEST: 421,
  /** 301 Moved Permanently (RFC 9110, section 15.4.2). */
  MOVED_PERMANENTLY: 301,
  /** 300 Multiple Choices (RFC 9110, section 15.4.1). */
  MULTIPLE_CHOICES: 300,
  /** 511 Network Authentication Required (RFC 6585, section 6). */
  NETWORK_AUTHENTICATION_REQUIRED: 511,
  /** 204 No Content (RFC 9110, section 15.3.5). */
  NO_CONTENT: 204,
  /** 203 Non-Authoritative Information (RFC 9110, section 15.3.4). */
  NON_AUTHORITATIVE_INFORMATION: 203,
  /** 406 Not Acceptable (RFC 9110, section 15.5.7). */
  NOT_ACCEPTABLE: 406,
  /** 404 Not Found (RFC 9110, section 15.5.5). */
  NOT_FOUND: 404,
  /** 501 Not Implemented (RFC 9110, section 15.6.2). */
  NOT_IMPLEMENTED: 501,
  /** 304 Not Modified (RFC 9110, section 15.4.5). */
  NOT_MODIFIED: 304,
  /** 200 OK (RFC 9110, section 15.3.1). */
  OK: 200,
  /** 206 Partial Content (RFC 9110, section 15.3.7). */
  PARTIAL_CONTENT: 206,
  /** 402 Payment Required (RFC 9110, section 15.5.3). */
  PAYMENT_REQUIRED: 402,
  /** 308 Permanent Redirect (RFC 9110, section 15.4.9). */
  PERMANENT_REDIRECT: 308,
  /** 412 Precondition Failed (RFC 9110, section 15.5.13). */
  PRECONDITION_FAILED: 412,
  /** 428 Precondition Required (RFC 6585, section 3). */
  PRECONDITION_REQUIRED: 428,
  /** 407 Proxy Authentication Required (RFC 9110, section 15.5.8). */
  PROXY_AUTHENTICATION_REQUIRED: 407,
  /** 416 Range Not Satisfiable (RFC 9110, section 15.5.17). */
  RANGE_NOT_SATISFIABLE: 416,
  /** 431 Request Header Fields Too Large (RFC 6585, section 5). */
  REQUEST_HEADER_FIELDS_TOO_LARGE: 431,
  /** 408 Request Timeout (RFC 9110, section 15.5.9). */
  REQUEST_TIMEOUT: 408,
  /** 205 Reset Content (RFC 9110, section 15.3.6). */
  RESET_CONTENT: 205,
  /** 303 See Other (RFC 9110, section 15.4.4). */
  SEE_OTHER: 303,
  /** 503 Service Unavailable (RFC 9110, section 15.6.4). */
  SERVICE_UNAVAILABLE: 503,
  /** 101 Switching Protocols (RFC 9110, section 15.2.2). */
  SWITCHING_PROTOCOLS: 101,
  /** 307 Temporary Redirect (RFC 9110, section 15.4.8). */
  TEMPORARY_REDIRECT: 307,
  /** 429 Too Many Requests (RFC 6585, section 4). */
  TOO_MANY_REQUESTS: 429,
  /** 401 Unauthorized (RFC 9110, section 15.5.2). */
  UNAUTHORIZED: 401,
  /** 422 Unprocessable Content (RFC 9110, section 15.5.21). */
  UNPROCESSABLE_CONTENT: 422,
  /** 415 Unsupported Media Type (RFC 9110, section 15.5.16). */
  UNSUPPORTED_MEDIA_TYPE: 415,
  /** 426 Upgrade Required (RFC 9110, section 15.5.22). */
  UPGRADE_REQUIRED: 426,
  /** 414 URI Too Long (RFC 9110, section 15.5.15). */
  URI_TOO_LONG: 414,
} as const;

/* eslint-disable jsdoc/check-tag-names -- TypeDoc reads @enum to list HttpStatus as an enumeration of its documented codes; see http-status.md */

/**
 * HTTP status codes by name: the codes RFC 9110 defines, apart from the three
 * it lists as deprecated or unused (305, 306, and 418), and the four RFC 6585
 * adds (428, 429, 431, and 511). Each name is the code's reason phrase in
 * constant case, as RFC 9110 and the IANA registry spell it: 413 is
 * `CONTENT_TOO_LARGE` and 422 is `UNPROCESSABLE_CONTENT`, the names RFC 9110
 * gave what earlier RFCs called "Payload Too Large" and "Unprocessable Entity".
 *
 * The object is frozen, so no module can change a code for every other module
 * that reads it. The type of the same name is the union of its codes, so like
 * an enum, `HttpStatus` names both the values and their type.
 *
 * @enum
 *
 * @example
 * ```ts
 * import { HttpStatus } from '@goodnight-dev/http';
 *
 * if (response.status === HttpStatus.NOT_FOUND) {
 *   return undefined;
 * }
 *
 * function reply(status: HttpStatus, body: string): Response {
 *   return new Response(body, { status });
 * }
 *
 * reply(HttpStatus.CREATED, 'saved'); // compiles
 * reply(299, 'saved'); // a type error: 299 is not in the table
 * ```
 */
export const HttpStatus: typeof httpStatus =
  /* @__PURE__ */ Object.freeze(httpStatus);
/* eslint-enable jsdoc/check-tag-names -- the @enum doc comment ends here */

/**
 * One of the status codes in {@link HttpStatus}: `100 | 101 | 200 | … | 511`.
 * A code the table does not name, such as 299, is a `number` but not an
 * `HttpStatus`.
 */
export type HttpStatus = (typeof HttpStatus)[keyof typeof HttpStatus];
