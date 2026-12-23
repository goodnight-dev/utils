# @goodnight-dev/types

TypeScript type utilities (deep read-only types) — part of the
@goodnight-dev utility suite.

Strict, modern TypeScript, ESM-only. The package holds types alone: it
has no runtime code and no dependencies, so importing from it adds
nothing to a bundle.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/types)](https://www.npmjs.com/package/@goodnight-dev/types)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/types
# or via npm
npm install @goodnight-dev/types
```

An application that only checks its own code against these types can
take the package as a dev dependency; a library whose published types
use them needs it as a dependency.

This package is not in the `@goodnight-dev/utils` umbrella yet: a new
package joins it in a minor release after its own 1.0.0. Until then,
depend on `@goodnight-dev/types` directly.

## API

### `ReadonlyDeep<T>`

`T` read-only all the way down: every property, index signature, and
element of `T`, and of each object, array, tuple, `Map`, and `Set`
inside it, is read-only. A value of `T` itself is assignable to it, so
data that a parser types as mutable can be handed to code that
declares it read-only.

```ts
import type { ReadonlyDeep } from '@goodnight-dev/types';

interface Order {
  id: string;
  note?: string;
  lines: { sku: string; quantity: number }[];
  total: [amount: number, currency: string];
  tags: Set<string>;
}

function describeOrder(order: ReadonlyDeep<Order>): string {
  order.lines.push(line); // a type error: the lines are read-only
  order.tags.add('rush'); // a type error: a ReadonlySet has no add
  return `${order.id}: ${String(order.lines.length)} lines`;
}

describeOrder(parsedOrder); // compiles: an `Order` is assignable
```

- An optional property stays as it is declared, under
  `exactOptionalPropertyTypes` too.
- An array becomes a read-only array, and a tuple a read-only tuple
  that keeps its labels and its optional and rest elements.
- A `Map` becomes a `ReadonlyMap` of read-only keys and values, and a
  `Set` a `ReadonlySet` of read-only items.
- A union is mapped member by member, so `null` and `undefined` stay.
- Left as they are: primitives, branded ones included; functions and
  constructors, which stay callable; and `Date` and `RegExp`, which
  change through their own methods and have no read-only form. Any
  other class instance is mapped like an object: its fields become
  read-only, but its methods still run.
- A type that refers to itself through an array, such as a JSON value,
  maps. One that refers to itself through a fixed-length tuple, such
  as `type List = [number, List] | []`, is too deep for TypeScript to
  map, and it reports error TS2589.

A lint rule that holds types to deep immutability, such as
eslint-plugin-functional's `type-declaration-immutability` with
is-immutable-type 5.0.4, rates `ReadonlyDeep` of plain data read-only
all the way down, though it can rate an array of arrays read-only at
the top only, and report it. It reports a type with a `Date` property,
but can miss a `Date` deeper in, such as one in an object inside
another.

## License

[MIT](./LICENSE) © Ian Goodnight
