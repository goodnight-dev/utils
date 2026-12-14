# `isInformational`

> Test whether a status code is in the 1xx (Informational) class:
> `true` for an integer from 100 to 199, `false` for anything else. It
> is `isSuccessful` with the 1xx bounds, so the reasoning, the
> alternatives, and the benchmark are in
> [`is-successful.md`](./is-successful.md). This file is repo-only —
> it is never published to npm.

## Chosen implementation

```ts
import {
  FIRST_INFORMATIONAL,
  LAST_INFORMATIONAL,
} from './status-classes';

export function isInformational(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_INFORMATIONAL &&
    status <= LAST_INFORMATIONAL
  );
}
```

The five class predicates are one shape with different bounds, each
written out in its own module rather than built from a shared helper,
so each is one expression that a bundler keeps or drops on its own.
The bounds come from the repo-only `status-classes.ts`, and tsdown
inlines them: the built `dist` compares against 100 and 199.

## Gotchas

- **Fetch never shows a 1xx.** An interim response is handled by the
  HTTP client, and `fetch` resolves with the final one. In Node, a
  `ClientRequest` emits `'information'` for each interim response
  other than 101, with its `statusCode`: that is where this predicate
  meets a real 1xx.
- **Codes the table does not name still count.**
  `isInformational(103)` is `true`: 103 Early Hints (RFC 8297) is
  registered, though `HttpStatus` does not name it.
