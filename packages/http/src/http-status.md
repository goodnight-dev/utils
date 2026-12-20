# `HttpStatus`

> HTTP status codes by name: a frozen object of the 47 codes that RFC
> 9110 defines (apart from 305, 306, and 418) and RFC 6585 adds (428,
> 429, 431, and 511), each named by its reason phrase in constant
> case, with a type of the same name for the union of the codes. This
> file is repo-only — it is never published to npm.

## Chosen implementation

```ts
const httpStatus = {
  /** 202 Accepted (RFC 9110, section 15.3.3). */
  ACCEPTED: 202,
  // … 45 more, in natural order
  /** 414 URI Too Long (RFC 9110, section 15.5.15). */
  URI_TOO_LONG: 414,
} as const;

/**
 * HTTP status codes by name: …
 *
 * @enum
 */
export const HttpStatus: typeof httpStatus =
  /* @__PURE__ */ Object.freeze(httpStatus);

export type HttpStatus = (typeof HttpStatus)[keyof typeof HttpStatus];
```

The shape is [ADR 0004](../../../docs/adr/0004-named-constants.md)'s
for a closed set that consumers use as a set: a flat, frozen object of
primitives with a PascalCase name, and a type of the same name for the
union of its values. This is the first public table in the suite, and
each part of it is there for a reason:

- **Frozen.** `as const` is compile-time only. Without
  `Object.freeze`, one module's `HttpStatus.OK = 201` would change the
  code every other module in the process reads.
  [Principle §1](../../../CONTRIBUTING.md#1-the-safest-most-performant-implementation-wins)
  takes the safe option, and it costs the table nothing in V8's
  representation (see Evidence).
- **Annotated with `typeof httpStatus`.** `isolatedDeclarations`
  requires an exported value's type to be readable from its
  declaration alone, which `Object.freeze(…)` is not (TS9010). The
  annotation names the unexported literal's type, so the declaration
  file carries
  `declare const httpStatus: { readonly ACCEPTED: 202; … }` beside the
  export, without every key written twice.
- **`/* @__PURE__ */`.** A bundler keeps a call it cannot prove free
  of side effects, and the object the call freezes with it. The
  annotation tells it the call can go when `HttpStatus` goes unused,
  so a consumer who imports only a predicate bundles no table.
  [`tree-shaking.test.ts`](../../utils/src/tree-shaking.test.ts)
  bundles the built `dist` and checks both directions.
- **A type of the same name.** Like an enum, `HttpStatus.NOT_FOUND` is
  a value and `HttpStatus` in a type position is the union
  `100 | 101 | 200 | … | 511`, so a parameter typed `HttpStatus`
  rejects 299 at compile time.
- **A doc comment on every code.** Each gives the code, its reason
  phrase, and the RFC section that defines it, generated from the IANA
  registry's references (RFC 6585's sections from its text). The
  comments reach the declaration file, so an editor's hover over
  `HttpStatus.NOT_FOUND` reads "404 Not Found (RFC 9110, section
  15.5.5)". The `@enum` tag has TypeDoc list the table as an
  enumeration of those documented members, where without it the API
  docs would show the type as an opaque `typeof httpStatus` and warn
  that `httpStatus` is not exported.

### Which codes

The table names the codes defined by the two RFCs it cites, as the
[IANA registry](https://www.iana.org/assignments/http-status-codes)
lists them (checked 2026-12-13):

- **RFC 9110's**, apart from the three it lists without a use: 305 Use
  Proxy (deprecated), and 306 and 418, both "(Unused)".
- **RFC 6585's four:** 428 Precondition Required, 429 Too Many
  Requests, 431 Request Header Fields Too Large, and 511 Network
  Authentication Required.

The registry lists 14 more, from other RFCs: WebDAV's and its
extensions' (102, 207, 208, 423, 424, 507, and 508), 103 Early Hints,
a temporary 104, 226 IM Used, 425 Too Early, 451 Unavailable For Legal
Reasons, 506 Variant Also Negotiates, and the obsolete 510. The table
leaves them out. A code can join it in a minor release, though see
Gotchas on what that does to the type, while taking one out would be a
breaking change, so the table starts from HTTP's own semantics, RFC
9110, and RFC 6585's four, and grows only by addition. The class
predicates read none of it: they class any integer by its first digit,
so `isClientError(451)` is `true`.

### Names

Each name is the code's reason phrase in constant case (ADR 0004,
decision 3): `Non-Authoritative Information` becomes
`NON_AUTHORITATIVE_INFORMATION`. The phrases are RFC 9110's, which
renamed two codes: 413 is `CONTENT_TOO_LARGE` (RFC 7231 called it
"Payload Too Large") and 422 is `UNPROCESSABLE_CONTENT` (RFC 4918's
"Unprocessable Entity"). Node's own `http.STATUS_CODES` still uses the
older phrase for both (Node 26.13.1), so names taken from Node's table
would be out of date.

[`http-status.test.ts`](./http-status.test.ts) holds the reason
phrases a second time, transcribed from the registry apart from the
table, and checks that the table is exactly those phrases in constant
case: a mistyped name or code in either copy fails the test.

## Alternatives considered

### 1. An unfrozen `as const` object

A plain object literal: `export const HttpStatus = { … } as const;`.
Simpler, and the type is the same, but `as const` is erased at compile
time, so at runtime any module can reassign a code for every other
module. Rejected for that, as ADR 0004 records.

### 2. A TypeScript `enum`

Ruled out by `erasableSyntaxOnly`: an enum emits runtime code that
type stripping cannot erase. A numeric enum also adds a reverse
mapping (`HttpStatus[404] === 'NOT_FOUND'`), which doubles the object.

### 3. One named export per code

```ts
export const NOT_FOUND = 404;
export const OK = 200;
```

The smallest bundle: each import tree-shakes alone, and tsdown inlines
it at the use. Rejected because the codes are a set that consumers use
as a set: there is no union type to type a parameter with, nothing to
iterate, and no lookup by name. And imported bare, several names stop
saying they are status codes: `OK`, `FOUND`, `GONE`, `CONFLICT`,
`CONTINUE`, and `ACCEPTED` read as anything else at a call site, where
`HttpStatus.FOUND` cannot. The cost of the chosen shape is the whole
table for a consumer who reads one code: reading one member of an
object keeps the object (ADR 0004), 1,017 bytes minified.

### 4. A namespace of named exports

`export * as HttpStatus from './status-codes'` over the form above.
Read-only without a call, and a type alias of the same name
type-checks, but esbuild builds the namespace as an object of getters
plus a helper that defines them: larger than a plain object, with a
getter call on every read (ADR 0004).

### 5. Node's `http.STATUS_CODES`

Node-only (this package runs in any JavaScript runtime), and the
opposite lookup: code to phrase, keyed by string. It is also mutable,
lists 418 "I'm a Teapot", and keeps the older phrases for 413 and 422.

## Evidence

Checked on 2026-12-13 with tsdown 0.23.8, esbuild 0.28.2, and Node
26.13.1 on an Apple M1 Max:

- **The annotation survives the build.** tsdown moves the literal into
  the call and keeps the comment:
  `const HttpStatus = /* @__PURE__ */ Object.freeze({ ACCEPTED: 202, … })`.
  `tree-shaking.test.ts` checks it through esbuild.
- **What each import bundles** (esbuild, minified, for the browser):
  `HttpStatus` alone is 1,017 bytes (588 gzipped); `isSuccessful`
  alone is 82 bytes, with no table.
- **Freezing keeps the table in fast mode.** Under
  `--allow-natives-syntax`, `%HasFastProperties(HttpStatus)` is `true`
  for the frozen table, as it is for an unfrozen copy of it, so
  freezing does not move the object to V8's slower dictionary
  representation.

## Gotchas

- **Adding a code changes the type.** A minor release that names a new
  code widens the `HttpStatus` union. Code that switches over
  `HttpStatus` exhaustively, with a `never` check in `default`, stops
  compiling until it handles the new code.
- **A response's status is a `number`.** `response.status` is typed
  `number`, not `HttpStatus`. Compare it with members
  (`response.status === HttpStatus.NOT_FOUND`), which type-checks,
  rather than passing it where an `HttpStatus` is required.
- **Assignment throws in a module.** `HttpStatus.OK = 201` is a type
  error in TypeScript. In JavaScript it throws a `TypeError` in strict
  mode, which every ES module runs in, and does nothing in a sloppy
  script.
