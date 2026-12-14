# `isRedirection`

> Test whether a status code is in the 3xx (Redirection) class: `true`
> for an integer from 300 to 399, `false` for anything else. It is
> `isSuccessful` with the 3xx bounds, so the reasoning, the
> alternatives, and the benchmark are in
> [`is-successful.md`](./is-successful.md). This file is repo-only —
> it is never published to npm.

## Chosen implementation

```ts
import {
  FIRST_REDIRECTION,
  LAST_REDIRECTION,
} from './status-classes';

export function isRedirection(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_REDIRECTION &&
    status <= LAST_REDIRECTION
  );
}
```

The five class predicates are one shape with different bounds, each
written out in its own module rather than built from a shared helper,
so each is one expression that a bundler keeps or drops on its own.
The bounds come from the repo-only `status-classes.ts`, and tsdown
inlines them: the built `dist` compares against 300 and 399.

## Gotchas

- **Not every 3xx is a redirect to follow.** The class is RFC 9110's
  "further action needs to be taken", which includes 304 Not Modified
  (use the cached copy) and 300 Multiple Choices (pick one), so
  `isRedirection(304)` is `true`. The Fetch standard's narrower
  "redirect status" is only 301, 302, 303, 307, and 308; test for
  those by name when the question is whether to follow a `Location`.
- **Fetch follows redirects by default.** With `redirect: 'follow'`,
  `response.status` is the final response's, so the only 3xx it shows
  are the ones fetch does not follow, such as 300 and 304. With
  `redirect: 'manual'`, a browser reports an opaque redirect with
  status 0, for which this returns `false`.
