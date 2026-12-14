# @goodnight-dev/http

## 0.1.0

### Minor Changes

- 52b505b: Add `@goodnight-dev/http`, for HTTP status codes by name and by class.
  `HttpStatus` names the codes RFC 9110 defines, apart from 305, 306,
  and 418, and the four RFC 6585 adds (428, 429, 431, and 511), each by
  its reason phrase in constant case (`NOT_FOUND`, `CONTENT_TOO_LARGE`):
  a frozen object, with a type of the same name for the union of its
  codes. `isInformational`, `isSuccessful`, `isRedirection`,
  `isClientError`, and `isServerError` test whether a status is in the
  1xx to 5xx class: `true` for an integer in the class's range,
  registered or not, and `false` for anything else, a fraction, `NaN`,
  or a value that is not a number included, which they never convert.
  The package stays out of the `@goodnight-dev/utils` umbrella until its
  own 1.0.0.
