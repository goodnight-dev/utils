# `isServerError`

> Test whether a status code is in the 5xx (Server Error) class:
> `true` for an integer from 500 to 599, `false` for anything else,
> 600 and above included. It is `isSuccessful` with the 5xx bounds, so
> the reasoning, the alternatives, and the benchmark are in
> [`is-successful.md`](./is-successful.md). This file is repo-only —
> it is never published to npm.

## Chosen implementation

```ts
import {
  FIRST_SERVER_ERROR,
  LAST_SERVER_ERROR,
} from './status-classes';

export function isServerError(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_SERVER_ERROR &&
    status <= LAST_SERVER_ERROR
  );
}
```

The five class predicates are one shape with different bounds, each
written out in its own module rather than built from a shared helper,
so each is one expression that a bundler keeps or drops on its own.
The bounds come from the repo-only `status-classes.ts`, and tsdown
inlines them: the built `dist` compares against 500 and 599.

## Gotchas

- **An invalid code is in no class.** RFC 9110 calls a code outside
  100 to 599 invalid, and tells a client that receives one to treat
  the response as a 5xx. `isServerError(600)` is still `false`: the
  class is a fact about the code, and the RFC's advice is a policy for
  the client. To follow it, treat a status that none of the five
  predicates accepts as a server error.
- **The class says who erred, not whether to retry.** 502, 503, and
  504 are often transient; 501 and 505 are not, and retrying them only
  repeats the failure. Decide a retry by code, not by class.
