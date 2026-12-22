# @goodnight-dev/utils

## 0.9.0

### Minor Changes

- 56e0cac: Add `isErrorWithCode`, which tests whether a value is an error that
  carries a string `code`, such as `'ENOENT'`, and, given a code,
  whether it carries that one. An error is what `Error.isError` reports
  one to be, so an error from another realm passes, though
  `instanceof Error` misses it; where the runtime has no
  `Error.isError`, the `Object.prototype.toString` tag decides. A `true`
  result narrows the value to `Error & { readonly code: string }`.
- f0b2479: Add `isOneOf` and `isKeyOf`. `isOneOf` tests whether a value is one of
  a list of allowed values, compared as `Array.prototype.includes`
  compares them, and takes a value of any type with no cast. `isKeyOf`
  tests whether a value is a string that names one of an object's own
  properties, so an inherited name such as `'toString'` does not pass. A
  `true` result narrows the value to the allowed values' type, or to the
  object's keys as strings.

### Patch Changes

- 40f454b: The doc comments that the built modules and their declarations carry
  name each generic function's type parameters and what `inSequence`
  yields, and give the internal helpers their parameters, results, and
  examples; a sentence in `kebabCase`'s and one in `runProcess`'s now
  start with a capital. The code is the same as in the previous release.
- 2adf8e3: `isIterable` reads a primitive's `Symbol.iterator` through the
  primitive's wrapper object, as `for...of` does, in place of reading it
  off the primitive itself. It gives the same answers; in V8 it is about
  1.8 times as fast on strings, numbers, and booleans, and about 1.4
  times as fast over a mix of values.
- Updated dependencies [56e0cac]
- Updated dependencies [f0b2479]
- Updated dependencies [40f454b]
- Updated dependencies [2adf8e3]
  - @goodnight-dev/predicate@0.10.0
  - @goodnight-dev/string@0.7.2

## 0.8.0

### Minor Changes

- 1116a10: Add `isArrayOf` and `isRecordOf`, type guards for an array whose every
  element, and a record whose every value, passes a type guard of the
  caller's. `isArrayOf` checks every index, holes included, so a sparse
  array fails where a check built on `every` would pass it. `isRecordOf`
  builds on `isRecord`, so a `Map`, a `Date`, or an object with any
  other prototype fails whatever it holds. A `true` result narrows the
  value to a read-only array or record of the guard's type.
- 592aeaa: Add `isAsyncIterable`, a type guard that tests whether a value has a
  `Symbol.asyncIterator` method, the method a `for await` loop looks for
  first. Async generator objects pass; arrays, strings, and other
  synchronous iterables, `null`, and `undefined` do not. A `true` result
  narrows the value to `AsyncIterable<unknown>`, and a union of
  iterables to its async member.

### Patch Changes

- Updated dependencies [1116a10]
- Updated dependencies [592aeaa]
- Updated dependencies [49eea14]
  - @goodnight-dev/predicate@0.9.0
  - @goodnight-dev/string@0.7.1

## 0.7.2

### Patch Changes

- Updated dependencies [ece846f]
  - @goodnight-dev/predicate@0.8.1

## 0.7.1

### Patch Changes

- 12d817b: The README carries the npm version, CI, and docs badges that the other
  packages' READMEs have. The built code is the same as in the previous
  release.

## 0.7.0

### Minor Changes

- 40c3b87: Require Node 24 or later: `engines.node` is now `>=24`, and CI no
  longer tests Node 22, which reaches end of life on 2027-04-30. The
  built code is the same as in the previous release.

### Patch Changes

- Updated dependencies [40c3b87]
  - @goodnight-dev/predicate@0.8.0
  - @goodnight-dev/string@0.7.0

## 0.6.0

### Minor Changes

- 8e1f054: Remove `@goodnight-dev/node` from the umbrella. The `./node` subpath
  is gone, and the main entry no longer re-exports `findUpSync`,
  `fingerprintDirSync`, `preferCommandSync`, `runProcess`, `whichSync`,
  or their types: install `@goodnight-dev/node` and import them from it.
  The umbrella now re-exports only packages that run in any JavaScript
  runtime, so all of it bundles for the browser, and it type-checks
  without `@types/node`.

## 0.5.5

### Patch Changes

- Updated dependencies [6150bd9]
  - @goodnight-dev/node@0.1.1

## 0.5.4

### Patch Changes

- Updated dependencies [de0d29f]
- Updated dependencies [3e74d88]
  - @goodnight-dev/predicate@0.7.0
  - @goodnight-dev/string@0.6.2

## 0.5.3

### Patch Changes

- Updated dependencies [f6fd355]
  - @goodnight-dev/predicate@0.6.0

## 0.5.2

### Patch Changes

- Updated dependencies [c4da5c1]
  - @goodnight-dev/string@0.6.1

## 0.5.1

### Patch Changes

- Updated dependencies [6786aad]
  - @goodnight-dev/string@0.6.0

## 0.5.0

### Minor Changes

- 78b6982: Add `@goodnight-dev/node`, a package of Node-platform utilities built on `node:`
  builtins only: `findUpSync` (walk up to a marker file or lockfile), `runProcess`
  (spawn and capture output, resolving with an outcome rather than rejecting),
  `whichSync` and `preferCommandSync` (PATH resolution, with a `python` →
  `python3`-style fallback), and `fingerprintDirSync` (a stable, order-independent
  directory fingerprint for build cache keys). It is re-exported from the umbrella
  at `@goodnight-dev/utils/node`.

### Patch Changes

- Updated dependencies [78b6982]
  - @goodnight-dev/node@0.1.0

## 0.4.4

### Patch Changes

- Updated dependencies [fa8f1d6]
  - @goodnight-dev/string@0.5.0

## 0.4.3

### Patch Changes

- Updated dependencies [d20b31d]
  - @goodnight-dev/predicate@0.5.0

## 0.4.2

### Patch Changes

- Updated dependencies [c3a7f99]
  - @goodnight-dev/predicate@0.4.0

## 0.4.1

### Patch Changes

- Updated dependencies [71de3f1]
  - @goodnight-dev/predicate@0.3.0

## 0.4.0

### Minor Changes

- 7ce9822: Raise the minimum supported Node.js to `>=22`. Node 20 reached
  end-of-life on 2026-04-30, so these packages are now built and tested only on
  Node 22, 24, and 26.

### Patch Changes

- Updated dependencies [7ce9822]
  - @goodnight-dev/predicate@0.2.0
  - @goodnight-dev/string@0.4.0

## 0.3.0

### Minor Changes

- e60da21: Add the `@goodnight-dev/predicate` package — runtime type and value
  predicates (`is*`), not limited to one input type. Ships `isAsciiString`,
  which tests whether a string contains only ASCII characters (U+0000–U+007F).
  Available standalone, via the umbrella subpath
  `@goodnight-dev/utils/predicate`, and from the umbrella barrel
  `@goodnight-dev/utils` — the new subpath is why `utils` takes a minor bump.

### Patch Changes

- Updated dependencies [e60da21]
  - @goodnight-dev/predicate@0.1.0

## 0.2.2

### Patch Changes

- Updated dependencies [b0d75c7]
  - @goodnight-dev/string@0.3.0

## 0.2.1

### Patch Changes

- Updated dependencies [f17c743]
  - @goodnight-dev/string@0.2.1

## 0.2.0

### Minor Changes

- 135d246: Adds a `camelCase` string utility.

### Patch Changes

- Updated dependencies [135d246]
  - @goodnight-dev/string@0.2.0

## 0.1.0

### Minor Changes

- 89591ac: Initial bootstrapping and publishing flow.

### Patch Changes

- Updated dependencies [89591ac]
  - @goodnight-dev/string@0.1.0
