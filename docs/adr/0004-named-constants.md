# 4. Named constants: where they live and what shape they take

- **Status:** Accepted
- **Date:** 2026-12-06

## Context

The packages compared against bare numbers.
`code >= 97 && code <= 122` means "a lowercase ASCII letter" only to a
reader who knows the ASCII table, and `code === 0x2028` means "a line
separator" only to one who knows Unicode. Run over every TypeScript
file, `@typescript-eslint/no-magic-numbers` found 127: 36 in shipped
code (all character codes, in `camelCase`, the shared delimited-case
engine, and `tokenize`), 45 in the benchmarked alternatives, 44 in
tests and fixtures, and 2 in the scaffold's plopfile.

The suite is also about to publish constants of its own. HTTP status
codes are the first candidate: a sibling project keeps them as a named
table, with a predicate for each status class. A public constant needs
a settled home and shape before it ships, because moving or reshaping
one later is a breaking change.

Two compiler settings already constrain the shape.
`erasableSyntaxOnly` rules out TypeScript `enum`, and
`isolatedDeclarations` requires every exported value's type to be
readable from its declaration alone.

## Decision

1. **Numbers have names.** `@typescript-eslint/no-magic-numbers` runs
   on every TypeScript file (shipped code, alternatives, tests,
   fixtures, and tooling), and the core `no-magic-numbers` on every
   JavaScript file, both with `enforceConst`. Only `-1`, `0`, `1`, and
   the bigint `0n` go unnamed. A number is named by a `const` or by
   the key of an object literal. In a test, a sample value is named
   for what it stands in for (`ANY_NUMBER`, `EXECUTABLE_MODE`).

2. **Constants live with their domain.** A public constant ships in
   the leaf whose functions read it (an HTTP status table beside the
   status-class predicates), not in a `constants` package. A constant
   and the functions that interpret it version together, a leaf takes
   no dependency on another leaf, and the umbrella barrel already
   offers everything from one import. Numbers that only
   implementations read live in a repo-only module that the barrel
   does not re-export, as `delimited-case.ts` is: `code-points.ts` for
   character codes, the module the benchmark hook knows (see
   [ADR 0003's amendment](./0003-substantiating-performance-claims.md#amendment-named-constants-in-benchmarks-2026-12-06)).

3. **Names come from the standard that defines the value,** in
   constant case, with the doc comment citing it: an RFC 9110 reason
   phrase (`TOO_MANY_REQUESTS`), a Unicode character name
   (`LATIN_SMALL_LETTER_A`, `NO_BREAK_SPACE`). A derived value is
   written as its derivation
   (`ASCII_CASE_OFFSET = LATIN_SMALL_LETTER_A - LATIN_CAPITAL_LETTER_A`),
   which `isolatedDeclarations` makes carry a `: number` annotation.

4. **Shape follows use.**
   - A value used on its own is a named `const` export. An ES module
     binding is read-only to importers, each export tree-shakes alone,
     and tsdown inlines it at each use.
   - A closed set that consumers use as a set (a union type,
     iteration, lookup by name) is a flat, frozen object of primitives
     with a PascalCase name, and a type of the same name for the union
     of its values:

     ```ts
     const httpStatus = { NOT_FOUND: 404, OK: 200 } as const;

     /** HTTP status codes by name (RFC 9110). */
     export const HttpStatus: typeof httpStatus =
       /* @__PURE__ */ Object.freeze(httpStatus);

     /** One of the status codes in `HttpStatus`. */
     export type HttpStatus =
       (typeof HttpStatus)[keyof typeof HttpStatus];
     ```

     `as const` is compile-time only. Unfrozen, one consumer's
     `HttpStatus.OK = 201` would change the value for every other
     module in the process, and
     [Principle §1](../../CONTRIBUTING.md#1-the-safest-most-performant-implementation-wins)
     picks the safe option. The `typeof` annotation on the unexported
     literal satisfies `isolatedDeclarations` without writing every
     key twice, and `/* @__PURE__ */` lets a bundler drop the call
     when the object goes unused
     ([Principle §4](../../CONTRIBUTING.md#4-every-export-tree-shakes)).

## Evidence

Checked on 2026-12-06 with TypeScript 6.0.3, tsdown 0.23.7 (rolldown
1.3.0, whose Oxc emitter writes the declarations), esbuild 0.28.2, and
Node 26.13.1:

- `export const X = Object.freeze({ … } as const)` fails
  `isolatedDeclarations` with TS9010. The `typeof httpStatus` form
  passes in tsc and in Oxc's `isolatedDeclaration`, and both emit
  `declare const httpStatus: { readonly NOT_FOUND: 404; readonly OK: 200 }`
  beside the export.
- When a consumer imports only a sibling export from the module,
  esbuild keeps an unannotated `Object.freeze(…)` call and the object
  it freezes. With `/* @__PURE__ */`, both are dropped.
- Reading one member of an object keeps the whole object in an esbuild
  bundle. Importing one named `const` keeps only that binding.
- tsdown inlines a `const` imported from another module at every use,
  the derived `ASCII_CASE_OFFSET` included. Built from this change,
  `@goodnight-dev/string`'s `dist/index.mjs` differs from `main`'s
  only in comments and in three `code < 128` checks that now read
  `code <= 127`. tsdown does not inline a constant declared in the
  module that uses it.
- Run natively, an imported constant costs a load that V8 does not
  fold: `tokenize` ran 16% slower and `camelCase` 6% slower than with
  literals. The same constants declared in the module that uses them
  matched the literals in one run, but not reliably across runs. The
  benchmarks therefore inline the values, as tsdown does (ADR 0003's
  amendment).

## Alternatives considered

- **TypeScript `enum`.** Ruled out by `erasableSyntaxOnly`: an enum
  emits runtime code that type stripping cannot erase, and a numeric
  enum adds a reverse mapping.
- **An unfrozen `as const` object,** the sibling project's form.
  Simpler, but any consumer can change it at runtime.
- **Named exports gathered into a namespace**
  (`export * as HttpStatus from './http-status-codes'`). Read-only
  without a call, and a type alias of the same name type-checks, but
  esbuild builds it as an object of getters plus a helper that defines
  them: larger than a plain object, with a getter call on every read.
- **A `constants` package.** Rejected for the reasons in decision 2.
  It would also be a grab bag, with nothing cohesive to version.
- **Constants declared in each module that uses them.** No benchmark
  hook needed, but it would repeat about 50 declarations across seven
  files, the alternatives included. tsdown would leave them as
  bindings, so the shipped speed would rest on V8 folding them, which
  it does not do reliably.
- **The rule on shipped code only.** Rejected: an alternative is a
  candidate for shipped code and is measured against it, and an
  unnamed number in a test is as opaque as one in source.

## Consequences

- The scanners in `@goodnight-dev/string` read named code points from
  a repo-only `code-points.ts`, and the JavaScript they ship is
  unchanged. `@goodnight-dev/predicate` has its own, for the ASCII
  bound its tests and alternatives use.
- Tests name their sample values. A few read longer; most now say what
  they test.
- `pnpm bench` depends on a load hook that knows `code-points.ts` by
  name and inlines its values. A new module of hot-loop constants
  needs the hook widened, or the benchmarks will understate the
  functions that read it.
- The first public table (`HttpStatus`) needs a test that it is
  frozen, and the tree-shaking fixture should prove that its
  `/* @__PURE__ */` annotation survives the tsdown build.
