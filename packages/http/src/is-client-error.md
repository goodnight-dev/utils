# `isClientError`

> Test whether a status code is in the 4xx (Client Error) class:
> `true` for an integer from 400 to 499, `false` for anything else. It
> is `isSuccessful` with the 4xx bounds, so the reasoning, the
> alternatives, and the benchmark are in
> [`is-successful.md`](./is-successful.md). This file is repo-only —
> it is never published to npm.

## Chosen implementation

```ts
import {
  FIRST_CLIENT_ERROR,
  LAST_CLIENT_ERROR,
} from './status-classes';

export function isClientError(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_CLIENT_ERROR &&
    status <= LAST_CLIENT_ERROR
  );
}
```

The five class predicates are one shape with different bounds, each
written out in its own module rather than built from a shared helper,
so each is one expression that a bundler keeps or drops on its own.
The bounds come from the repo-only `status-classes.ts`, and tsdown
inlines them: the built `dist` compares against 400 and 499.

## Gotchas

- **The class says who erred, not whether to retry.** Some client
  errors invite another attempt: 401 with credentials, 408 after a
  timeout, 429 after the `Retry-After` delay. Most do not. Decide a
  retry by code, not by class.
- **Codes the table does not name still count.** `isClientError(451)`
  is `true`: 451 Unavailable For Legal Reasons (RFC 7725) is
  registered, though `HttpStatus` does not name it.
