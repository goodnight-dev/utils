# @goodnight-dev/predicate

Runtime type and value predicates (`is*`) — part of the @goodnight-dev
utility suite. Not limited to one input type: a predicate's name and
signature say what it checks (`isAsciiString`, and more to come).

Strict, modern, ESM-only TypeScript. Fully typed, tree-shakable, zero
runtime dependencies.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/predicate)](https://www.npmjs.com/package/@goodnight-dev/predicate)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/predicate
# or via npm
npm install @goodnight-dev/predicate
```

## Usage

```ts
import { isAsciiString } from '@goodnight-dev/predicate';

isAsciiString('hello'); // => true
isAsciiString('café'); // => false
isAsciiString(42); // => false
```

The same utilities are available through the umbrella package, if
you'd rather depend on one thing:

```ts
import { isAsciiString } from '@goodnight-dev/utils/predicate';
import { isAsciiString } from '@goodnight-dev/utils';
```

## API

### `isArrayOf<T>(value: unknown, isItem: (item: unknown) => item is T): value is readonly T[]`

Returns `true` if the value is an array and every element passes the
type guard `isItem`, `false` otherwise. Every index is checked, holes
included: a hole reads as `undefined`, so `[, 'a']` is not an array of
strings, where a check built on `every` would skip the hole. As a type
guard, a `true` result narrows the value to a read-only array of the
guard's type. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-array-of.md)
for the alternatives considered and why this approach was chosen.

### `isAsciiString(value: unknown): value is AsciiString`

Returns `true` if the value is a string and every character in it is
ASCII (U+0000–U+007F), `false` otherwise (and `true` for an empty
string). Non-string values return `false`. As a type guard, a `true`
result narrows the value to `AsciiString`, a branded `string` that the
package also exports as a type, so a function can require text that
has already passed the check. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-ascii-string.md)
for the alternatives considered and why this approach was chosen.

### `isAsyncIterable(value: unknown): value is AsyncIterable<unknown>`

Returns `true` if the value has a `Symbol.asyncIterator` method, the
method a `for await` loop looks for first — `true` for async generator
objects and any object that implements the async iteration protocol;
`false` for arrays, strings, and other synchronous iterables, and for
`null` and `undefined`. As a type guard, a `true` result narrows the
value to `AsyncIterable<unknown>`, and a union of iterables to its
async member. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-async-iterable.md)
for the alternatives considered and why this approach was chosen.

### `isDefined<T>(value: T): value is NonNullable<T>`

Returns `true` if the value is neither `undefined` nor `null`, `false`
otherwise. Falsy values such as `0`, `''`, and `false` are defined, so
they pass — unlike `filter(Boolean)`. As a type guard,
`array.filter(isDefined)` narrows a `(T | undefined)[]` to a `T[]`.
See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-defined.md)
for the alternatives considered and why this approach was chosen.

### `isErrorWithCode(value: unknown, code?: string): value is Error & { readonly code: string }`

Returns `true` if the value is an error whose `code` is a string, as a
runtime's errors carry one (`'ENOENT'`, `'ERR_INVALID_ARG_TYPE'`),
and, given a code, if it is that one; `false` otherwise, for an error
with no code as for a plain object that carries one. An error is what
`Error.isError` reports one to be, so an error from another realm (a
`vm` context, an iframe) passes, though `instanceof Error` misses it.
Where the runtime has no `Error.isError`, an object whose
`Object.prototype.toString` tag is `Error` passes instead. As a type
guard, a `true` result narrows the value to
`Error & { readonly code: string }`. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-error-with-code.md)
for the alternatives considered and why this approach was chosen.

### `isIterable(value: unknown): value is Iterable<unknown>`

Returns `true` if the value implements the iterable protocol (a
callable `Symbol.iterator`), so it can drive a `for...of` loop or the
spread operator — `true` for arrays, strings, `Map`, `Set`, and
generator objects; `false` for plain objects, `null`, and `undefined`.
See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-iterable.md)
for the alternatives considered and why this approach was chosen.

### ``isKeyOf<T extends object>(value: unknown, object: T): value is `${Extract<keyof T, number | string>}` ``

Returns `true` if the value is a string that names one of the object's
own properties, as `Object.hasOwn` reports them; `false` otherwise. An
inherited name such as `'toString'` returns `false`, though the `in`
operator accepts it, and so does every value that is not a string,
symbols included. As a type guard, a `true` result narrows the value
to the object's keys as strings (a numeric key `1` as `'1'`), so it
can index the object without a cast. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-key-of.md)
for the alternatives considered and why this approach was chosen.

### `isOneOf<const T extends readonly unknown[]>(value: unknown, allowed: T): value is T[number]`

Returns `true` if the value is one of the allowed values, compared as
`Array.prototype.includes` compares them: `NaN` matches `NaN`, and
`-0` matches `0`. Unlike `includes` on a read-only array of literals,
it takes a value of any type with no cast. As a type guard, a `true`
result narrows the value to the allowed values' type, and a list
written in the call keeps its literal types. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-one-of.md)
for the alternatives considered and why this approach was chosen.

### `isRecord(value: unknown): value is Record<string, unknown>`

Returns `true` if the value is a plain object (a "record") — that is,
an object with a prototype of `null` or `Object.prototype`. Returns
`false` for arrays, functions, `null`, and any object with a custom
prototype. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-record.md)
for the alternatives considered and why this approach was chosen.

### `isRecordOf<T>(value: unknown, isValue: (item: unknown) => item is T): value is Readonly<Record<string, T>>`

Returns `true` if the value is a record, as `isRecord` defines one,
and the value under every own enumerable string key passes the type
guard `isValue`; `false` otherwise. A `Map`, a `Date`, and any other
object with a custom prototype return `false`, whatever they hold. As
a type guard, a `true` result narrows the value to a read-only record
of the guard's type. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/predicate/src/is-record-of.md)
for the alternatives considered and why this approach was chosen.

## License

[MIT](./LICENSE) © Ian Goodnight
