# @goodnight-dev/predicate

## 0.10.0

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

## 0.9.0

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

## 0.8.1

### Patch Changes

- ece846f: The README lists `isIterable` and `isRecord` with the type guards they
  return, `value is Iterable<unknown>` and
  `value is Record<string, unknown>`, in place of `boolean`. The built
  code is the same as in the previous release.

## 0.8.0

### Minor Changes

- 40c3b87: Require Node 24 or later: `engines.node` is now `>=24`, and CI no
  longer tests Node 22, which reaches end of life on 2027-04-30. The
  built code is the same as in the previous release.

## 0.7.0

### Minor Changes

- de0d29f: `isAsciiString` now accepts `unknown` and is a type guard. It returns `false`
  for any non-string value, and a `true` result narrows the value to the newly
  exported `AsciiString` type, a branded `string`. The brand keeps the `false`
  branch sound: a string that fails the check is still a `string`, so the guard
  does not remove `string` from the type.
  
  Two edge cases when upgrading:
  
  - `array.filter(isAsciiString)` now infers `AsciiString[]` instead of
    `string[]`. Reading from the result is unchanged, but pushing a plain string
    into it is a type error; annotate the variable as `string[]` if it will be
    mutated.
  - JavaScript callers that passed a non-string previously got the result of
    testing its string form, so `null`, `undefined`, and `42` returned `true`.
    They now return `false`, and a symbol returns `false` instead of throwing.

## 0.6.0

### Minor Changes

- f6fd355: Add `isDefined`, a predicate that tests whether a value is neither `undefined`
  nor `null`. Falsy values such as `0`, `''`, and `false` are defined, so they
  pass. As a generic type guard, a `true` result narrows the value to
  `NonNullable<T>`, so `array.filter(isDefined)` turns a `(T | undefined)[]` into
  a `T[]`.

## 0.5.0

### Minor Changes

- d20b31d: Add `isRecord`, a predicate that tests whether a value is a plain object — one
  whose prototype is `Object.prototype` or `null`. Returns `true` for object
  literals, `new Object()`, and `Object.create(null)`, and `false` for arrays,
  functions, primitives, `null`, built-in exotic objects (`Map`, `Set`, `Date`,
  …), and class instances. As a type guard, a `true` result narrows the value to
  `Record<string, unknown>`.

## 0.4.0

### Minor Changes

- c3a7f99: `isIterable` is now a type guard: it narrows a `true` result to
  `Iterable<unknown>`, so callers can spread the value or drive it with
  `for...of` without a cast. Runtime behaviour is unchanged.

## 0.3.0

### Minor Changes

- 71de3f1: Add `isIterable`, a predicate that tests whether a value satisfies
  the iterable protocol (a callable `Symbol.iterator`). Returns `true` for
  arrays, strings, `Map`, `Set`, typed arrays, and generator objects, and
  `false` for plain objects, `null`, and `undefined`.

## 0.2.0

### Minor Changes

- 7ce9822: Raise the minimum supported Node.js to `>=22`. Node 20 reached
  end-of-life on 2026-04-30, so these packages are now built and tested only on
  Node 22, 24, and 26.

## 0.1.0

### Minor Changes

- e60da21: Add the `@goodnight-dev/predicate` package — runtime type and value
  predicates (`is*`), not limited to one input type. Ships `isAsciiString`,
  which tests whether a string contains only ASCII characters (U+0000–U+007F).
  Available standalone, via the umbrella subpath
  `@goodnight-dev/utils/predicate`, and from the umbrella barrel
  `@goodnight-dev/utils` — the new subpath is why `utils` takes a minor bump.
