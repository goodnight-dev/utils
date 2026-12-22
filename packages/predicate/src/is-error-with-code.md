# `isErrorWithCode`

> Test whether a value is an error that carries a string `code`, as a
> runtime's errors do (`'ENOENT'`, `'ERR_INVALID_ARG_TYPE'`), and,
> given a code, whether it carries that one. An error is what
> `Error.isError` reports one to be, so an error from another realm
> passes, though `instanceof Error` misses it; where the runtime has
> no `Error.isError`, the `Object.prototype.toString` tag decides.
> This file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export function isErrorWithCode(
  value: unknown,
  code?: string,
): value is Error & { readonly code: string } {
  if (!isError(value)) {
    return false;
  }

  const { code: carried } = value;
  return (
    typeof carried === 'string' &&
    (code === undefined || carried === code)
  );
}

function hasIsError(errorConstructor: unknown): errorConstructor is {
  readonly isError: (value: unknown) => value is Error;
} {
  return (
    typeof errorConstructor === 'function' &&
    'isError' in errorConstructor &&
    typeof errorConstructor.isError === 'function'
  );
}

function isError(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return hasIsError(Error)
    ? Error.isError(value)
    : Object.prototype.toString.call(value) === '[object Error]';
}
```

Four decisions shape it.

**An error is what `Error.isError` reports.** It answers from the
object itself, so an error made in another realm passes: one from a
`vm` context, or from an iframe. Errors cross realms where this guard
is meant to run. A runtime makes its own errors, such as `'ENOENT'`
from reading a file, in its main realm, and a test runner that runs
each test file in a `vm` context catches them in another. There
`instanceof Error` is false for every one of them (alternative 3): in
Node 24 and 26, an error from the file system, a child process,
`zlib`, `util.parseArgs`, `URL`, `assert`, and module loading each
failed `instanceof Error` in a `vm` context and passed
`Error.isError`. It also refuses what only looks like an error: an
object made from `Error.prototype` alone, a proxy of an error, and an
object that sets its tag to `Error`.

**Looked for on each call, with the tag as the fallback.**
`Error.isError` is newer than the package's ES2023 types, and a
runtime that predates it lacks it, though Node 24 and 26 have it. The
package runs in any JavaScript runtime, so the guard looks for it and,
where it is missing, falls back to the `Object.prototype.toString`
tag, which every runtime has and which also tells an error from
another realm (alternative 4 shows where the two part). It looks on
each call, though looking once at load ran about 2% faster
(alternative 1): looking on each call follows an `Error.isError`
installed after the module loads, lets a test reach the fallback by
taking `Error.isError` away, and leaves the module nothing to compute
at its top level, as CONTRIBUTING asks. `hasIsError` is a type guard,
so the call is typed without a cast.

**The code is read once, typed `unknown`.** The internal guard narrows
to `Error & { readonly code?: unknown }`, true of any object, so the
code is read without a cast and without `in`, and read once, so a
getter's answer is the one tested and compared. Narrowing with `in`,
as TypeScript narrows an `Error`, looks the code up before it is read
and ran about 1.18 times as slow (alternative 2).

**Only a string code, and a `string` in the narrowed type.** A
runtime's codes are strings, so a number fails, such as the legacy
`code` of a `DOMException`. The narrowed type is
`Error & { readonly code: string }`, not the code passed. A generic
code would narrow to its literal, but an argument typed
`'ENOENT' | undefined` would then narrow to `'ENOENT'` when it is
`undefined`, when any code passes. Overloads would close that gap at
the cost of a second signature, for a code the caller has just
written.

## Alternatives considered

### 1. `Error.isError`, looked for once at load

```ts
const isErrorLookedUpAtLoad = hasIsError(Error)
  ? Error.isError
  : isTaggedError;
```

- Correct: it answers as the chosen form does, and ran about 2%
  faster, ahead in each of the ten runs. Rejected for what that costs:
  it keeps the check it found at load, so it misses an `Error.isError`
  installed after the module loads; a test reaches its fallback only
  by loading the module again without `Error.isError`; and it computes
  a value at the module's top level, which CONTRIBUTING asks a shipped
  module to avoid or to mark as pure.

### 2. The code read through `in`

```ts
return (
  isError(value) &&
  'code' in value &&
  typeof value.code === 'string' &&
  (code === undefined || value.code === code)
);
```

- Correct, with `isError` narrowing to `Error` alone. Rejected on
  speed: `in` looks the code up, and it is read again to test it and
  again to compare it. It ran about 1.18 times as slow.

Alternatives 3 to 5 tell an error their own way, each with a guard in
place of `isError`, then read the code as the chosen form does.

### 3. `instanceof Error`

```ts
function isErrorInstance(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return value instanceof Error;
}
```

- **Disqualified**: false for an error from another realm, which is
  every runtime error that a test runner catches in a `vm` context;
  and true for an object made from `Error.prototype` alone, or a proxy
  of an error, though no error is behind either. The parity test shows
  the divergence.

### 4. The `Object.prototype.toString` tag alone

```ts
function isTaggedError(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return Object.prototype.toString.call(value) === '[object Error]';
}
```

- **Disqualified**: an error whose class sets a `Symbol.toStringTag`
  of its own fails, and an object that sets the tag to `Error` passes.
  Every runtime has it, though, and it tells an error from another
  realm, so the chosen form falls back to it where `Error.isError` is
  missing.

### 5. A `name` and a `message`

```ts
function isErrorShaped(
  value: unknown,
): value is Error & { readonly code?: unknown } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'message' in value &&
    typeof value.message === 'string'
  );
}
```

- **Disqualified**: a plain object shaped like an error passes, such
  as an error body parsed from JSON, which carries a code though
  nothing threw it.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-error-with-code.alternatives.ts`](./is-error-with-code.alternatives.ts);
their correctness is gated by
[`is-error-with-code.alternatives.test.ts`](./is-error-with-code.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-22, modules loaded natively (no Vite module runner), over
`ERROR_WITH_CODE_INPUTS` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts), each input checked
for `ERROR_CODE` and for any code. The load average stayed between 6
and 9; each figure is the median of ten runs of the bench file, five
in each task order. Higher `hz` (passes over the inputs per second) is
better.

| Implementation                                        | hz (median) | vs. chosen               |
| ----------------------------------------------------- | ----------: | ------------------------ |
| `Error.isError`, looked for once at load              |   1,841,114 | 1.02× faster than chosen |
| **chosen** (`Error.isError`, looked for in each call) |   1,808,229 | —                        |
| the code read through `in`                            |   1,545,194 | chosen 1.18× faster      |

For reference only, the disqualified forms: `instanceof Error` at
2,492,955 `hz`, the tag alone at 1,631,414, and a `name` and a
`message` at 1,016,531, against the chosen form's 1,824,870 in the
same runs.

Reading the table:

- Looking for `Error.isError` on each call costs about 2%: looking
  once at load led in each of the ten runs, by 0.9% to 2.8%. The
  chosen form pays it for what looking at load would cost (alternative
  1).
- `in` looks the code up before it is read, and the code is then read
  twice; it ran 1.16 to 1.25 times as slow.
- `instanceof Error` ran about 1.37 times as fast as the chosen form,
  the speed of a check that is wrong for another realm's errors. The
  chosen form ran about 1.12 times as fast as the tag alone, so where
  a runtime has both, the exact check is also the faster one.

## Gotchas

- **An error from another realm passes, and `instanceof Error` may
  still say no.** A `true` result narrows the value to `Error`, but
  for another realm's error `value instanceof Error` stays `false`.
- **A proxy of an error fails**, and so does an object made from
  `Error.prototype` alone, though `instanceof Error` accepts both:
  `Error.isError` finds no error behind either.
- **A `DOMException` fails**: its `code` is a number, `20` for an
  `AbortError`. `AbortSignal.abort()` gives one as its reason, and
  `fetch` rejects with that reason, so tell such an abort by its
  `name`; an abort from `node:timers/promises` carries the string code
  `'ABORT_ERR'`.
- **Where the runtime has no `Error.isError`, the tag decides.** There
  an error whose class sets a `Symbol.toStringTag` of its own fails,
  and an object that spoofs the tag passes.
- **The code is read through the prototype chain**, so a code that a
  class defines, as a getter or otherwise, counts.
- **An empty code passes when no code is given**: `''` is a string.
