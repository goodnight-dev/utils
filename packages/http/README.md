# @goodnight-dev/http

HTTP utilities (status codes by name and by class) — part of the
@goodnight-dev utility suite.

Strict, modern, ESM-only TypeScript. Fully typed, tree-shakable, zero
runtime dependencies, and no Node built-ins: it runs in any JavaScript
runtime.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/http)](https://www.npmjs.com/package/@goodnight-dev/http)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/http
# or via npm
npm install @goodnight-dev/http
```

This package is not in the `@goodnight-dev/utils` umbrella yet: a new
package joins it in a minor release after its own 1.0.0. Until then,
depend on `@goodnight-dev/http` directly.

## API

### `HttpStatus`

HTTP status codes by name: the codes RFC 9110 defines, apart from the
three it lists as deprecated or unused (305, 306, and 418), and the
four RFC 6585 adds (428, 429, 431, and 511). Each name is the code's
reason phrase in constant case, as RFC 9110 and the IANA registry
spell it, so 413 is `CONTENT_TOO_LARGE` and 422 is
`UNPROCESSABLE_CONTENT`.

The object is frozen, so no module can change a code for the others,
and a type of the same name is the union of its codes:

```ts
import { HttpStatus } from '@goodnight-dev/http';

if (response.status === HttpStatus.NOT_FOUND) {
  return undefined;
}

function reply(status: HttpStatus, body: string): Response {
  return new Response(body, { status });
}

reply(HttpStatus.CREATED, 'saved'); // compiles
reply(299, 'saved'); // a type error: 299 is not in the table
```

### The class predicates

`isInformational(status)`, `isSuccessful(status)`,
`isRedirection(status)`, `isClientError(status)`, and
`isServerError(status)` test whether a status code is in the 1xx, 2xx,
3xx, 4xx, or 5xx class (RFC 9110, section 15). Each takes a `number`
and returns `true` for an integer in its class's range, registered or
not: RFC 9110 has a client treat a code it does not recognize by its
first digit, so 299 is successful and 451 is a client error. Anything
else is `false`, including a fraction, `NaN`, a code outside 100 to
599, and, from untyped code, a value that is not a number, which they
never convert.

```ts
import {
  HttpStatus,
  isClientError,
  isSuccessful,
} from '@goodnight-dev/http';

isSuccessful(HttpStatus.NO_CONTENT); // => true
isSuccessful(299); // => true: no RFC registers it, but it is 2xx
isSuccessful(HttpStatus.NOT_MODIFIED); // => false: 304 is 3xx
isClientError(451); // => true: Unavailable For Legal Reasons
isClientError(450.5); // => false: not a status code
```

The predicates do not read the table, so importing one bundles the
predicate alone (82 bytes minified), not the table.

## License

[MIT](./LICENSE) © Ian Goodnight
