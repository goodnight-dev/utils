# `ReadonlyDeep`

> A type that makes `T` read-only all the way down: every property,
> index signature, and element, at every depth. Tuples stay tuples,
> `Map` and `Set` become their read-only forms, and functions,
> constructors, primitives, `Date`, and `RegExp` are left as they are.
> A value of `T` is assignable to it. It has no run-time code. This
> file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export type ReadonlyDeep<T> = T extends
  | ((...parameters: never) => unknown)
  | (abstract new (...parameters: never) => unknown)
  | bigint
  | boolean
  | Date
  | number
  | RegExp
  | string
  | symbol
  ? T
  : T extends readonly unknown[]
    ? T[number][] extends T
      ? readonly ReadonlyDeep<T[number]>[]
      : { readonly [Key in keyof T]: ReadonlyDeep<T[Key]> }
    : T extends ReadonlyMap<unknown, unknown> | ReadonlySet<unknown>
      ? T extends ReadonlyMap<infer Key, infer Value>
        ? ReadonlyMap<ReadonlyDeep<Key>, ReadonlyDeep<Value>>
        : T extends ReadonlySet<infer Item>
          ? ReadonlySet<ReadonlyDeep<Item>>
          : never
      : T extends object
        ? { readonly [Key in keyof T]: ReadonlyDeep<T[Key]> }
        : T;
```

One conditional type, distributive over `T`, so a union is mapped
member by member and `null` and `undefined` pass through. Its
branches, in order:

**What stays as it is.** Primitives come first. A branded primitive,
such as predicate's `AsciiString`
(`string & { readonly [brand]: true }`), counts as an object to
`T extends object`, and mapped like one it becomes an object of
`string`'s methods that no `string` parameter accepts. Functions and
constructors stay as they are, so they can still be called and
constructed: a mapped function loses its call signature, and a mapped
class its `new`. `Date` and `RegExp` stay too. Each changes through
its own methods (`setTime`, and `exec` moving `lastIndex`) and has no
read-only form to map to. Mapped like an object, a `Date` would keep
`setTime` and still look read-only, to the lint rule as well (see
below), which is worse than looking like what it is.

**An array, then a tuple.** `T[number][] extends T` holds for an array
(`string[]`, `readonly string[]`) and fails for a tuple, one with a
rest element included: `[string, ...number[]]` promises a string at
its first position, which a `(string | number)[]` does not. An array
becomes `readonly ReadonlyDeep<T[number]>[]`. Written that way, the
element type is a deferred reference, which TypeScript resolves only
when it is read, so a type that refers to itself through an array,
such as a JSON value, maps. A tuple goes through the homomorphic
mapped type, `{ readonly [Key in keyof T]: ReadonlyDeep<T[Key]> }`,
which TypeScript maps element by element into a read-only tuple,
keeping its labels and its optional and rest elements.

**`Map` and `Set`.** A `Map` or a `ReadonlyMap` becomes a
`ReadonlyMap` of read-only keys and values, and a `Set` or a
`ReadonlySet` a `ReadonlySet` of read-only items. Mapped like an
object instead, a map would keep `set`, `delete`, and `clear`. The
`infer`s that read the contents sit behind one check,
`T extends ReadonlyMap<unknown, unknown> | ReadonlySet<unknown>`,
which every other object fails at once; without it, every object would
be matched against both to infer their contents, for a quarter more
instantiations (alternative 4). Past the check, `T` is a map or a set,
so the last branch, `never`, is never taken.

**Every other object** goes through the same homomorphic mapped type.
Each property and index signature becomes read-only, an optional
property stays exactly as declared (under
`exactOptionalPropertyTypes`, `note?: string` does not gain
`| undefined`), and a method becomes a read-only property that holds
the same function. What is not an object (`unknown`, and `never` after
distribution) stays as it is.

A value of the mutable type is assignable to the result: TypeScript
lets a mutable property or array stand where a read-only one is
declared, and the mapped forms keep every member. So a value that a
parser types as mutable can reach code that declares it read-only.

## What the immutability rule makes of it

The lint config holds every type declaration to `ReadonlyDeep` with
eslint-plugin-functional's `type-declaration-immutability`, which
rates a type through is-immutable-type (5.0.4 here), so `pnpm lint`
rates the aliases in the tests as a consumer's lint may rate theirs.
With the plugin's default overrides and its cache off, an alias of
`ReadonlyDeep` of:

| Type                                                  | Rating                                                       |
| ----------------------------------------------------- | ------------------------------------------------------------ |
| Plain data: objects, arrays, tuples, index signatures | `ReadonlyDeep` or `Immutable`                                |
| An array of arrays, such as `number[][]`              | `ReadonlyShallow`: reported, though nothing in it can change |
| A `Map` or a `Set`                                    | `ReadonlyDeep`                                               |
| A JSON value, which refers to itself                  | `ReadonlyDeep`                                               |
| An object with a `Date` property                      | `ReadonlyShallow`: reported, as it should                    |
| An object with a `Date` in an object it holds         | `Immutable` or `ReadonlyDeep`: not reported                  |
| An object with a `Date` in an array, a map, or a set  | Reported or not, by the rest of the type (below)             |
| A class instance                                      | `Immutable`, though methods can change it                    |

The array of arrays and a `Date` held deeper owe their ratings to how
is-immutable-type 5.0.4 caches what it works out about a type: its
rating, its rating so far, or a mark that it is being rated. It caches
each under the type's node, where the type has one, and under its
recursion identity, which TypeScript gives every instantiation of one
generic type alike. The types `ReadonlyDeep` builds below the alias
have no node of their own, so each is looked up by an identity it
shares with every other of its kind: the objects `ReadonlyDeep` maps
share one, and so do the arrays it builds, its `ReadonlyMap`s, and its
`ReadonlySet`s. Of each kind, the rule rates only the first it
reaches, going depth first from the last property or element to the
first, and every later one takes what is cached for that first one:

- **Inside the first object.** An object finds the mark, counts as a
  reference back to it, and adds nothing to the rating. So no object
  inside the alias's object is rated, nor anything it holds:
  `ReadonlyDeep<{ inner: { placed: Date } }>` rates `Immutable`.
  Written out, `{ readonly inner: { readonly placed: Date } }` is
  reported, since an object type written out has an identity of its
  own.
- **Inside the first array, map, or set.** An array takes what is
  cached for the first at that point, which makes
  `ReadonlyDeep<number[][]>` `ReadonlyShallow`. Written out in an
  object type, `{ readonly matrix: readonly (readonly number[])[] }`
  rates the same, as arrays written out there share `ReadonlyArray`'s
  identity. A map inside the first map and a set inside the first set
  go unrated: `ReadonlyDeep<Map<string, Map<string, Date>>>` rates
  `ReadonlyDeep`.
- **Beside the first.** One the rule reaches after the first takes the
  first one's rating: `ReadonlyDeep<{ dates: Date[]; ids: number[] }>`
  rates `ReadonlyDeep`, the rating of `ids`, while
  `ReadonlyDeep<{ ids: number[]; dates: Date[] }>` is reported.

So the rule reports a `Date` held directly by the first object, array,
map, or set of its kind that it reaches, and can miss one anywhere
else. A `RegExp` fares the same.

With the cache on, is-immutable-type keeps what it caches for the
whole lint, so a type can also take what was cached for another alias,
and a rating can depend on the order the aliases are linted in. Here,
the JSON alias rated `ReadonlyShallow` when the alias that holds a
`Date` was linted before it, and `ReadonlyDeep` otherwise.
eslint-plugin-functional turns the cache off when `NODE_ENV` is
`test`, as `eslint.config.js` sets it, and each rating then starts
from an empty cache. That fixes the order, and nothing else above.

Upstream, issue
[is-immutable-type#625](https://github.com/RebeccaStevens/is-immutable-type/issues/625)
tracks the cache key, and pull request
[is-immutable-type#659](https://github.com/RebeccaStevens/is-immutable-type/pull/659)
would change it. With its changes applied by hand to 5.0.4, the order
stops mattering, and the cases beside the first, the maps and sets
inside the first, and the arrays of arrays rate right. But one inside
the first that is not among the first one's type arguments still
counts as a reference back, so
`ReadonlyDeep<{ inner: { placed: Date } }>` still rates `Immutable`,
as
[a comment on the pull request](https://github.com/RebeccaStevens/is-immutable-type/pull/659#issuecomment-8007222490)
reports. Both were open on 2026-12-23, when the ratings above were
taken with eslint-plugin-functional 10.0.1 and TypeScript 6.0.3.

## Alternatives considered

Alternatives 2 to 4 are checked in as types in
`readonly-deep.alternatives.ts`, and
`readonly-deep.alternatives.test.ts` pins where each fails or agrees.
Alternatives 5 to 7 are one-line edits of the chosen form, and 8 is a
published package. The costs are under "Type-checking cost".

### 1. `Readonly<T>`

TypeScript's own mapped type makes the first level read-only and no
more: under `Readonly<{ lines: { quantity: number }[] }>`,
`value.lines.push(line)` compiles, and so does a write to a line's
`quantity`.

### 2. An array branch through `infer` (`ReadonlyDeepArrayBranch`)

`T extends readonly (infer Item)[] ? readonly ReadonlyDeep<Item>[]`
before one mapped type for objects. Its element reference is deferred,
so a JSON value maps, but a tuple becomes an array: `[string, number]`
comes out `readonly (number | string)[]`, losing its positions,
labels, and optional elements. Like alternative 3, it turns a branded
primitive into an object and a class into something `new` refuses, and
maps a `Map`, a `Set`, and a `Date` like objects, which keep `set` and
`setTime` while is-immutable-type rates them `Immutable`. It costs a
little less than the chosen form.

### 3. One homomorphic mapped type (`ReadonlyDeepMapped`)

```ts
type ReadonlyDeepMapped<T> = T extends (
  ...parameters: never
) => unknown
  ? T
  : T extends object
    ? { readonly [Key in keyof T]: ReadonlyDeepMapped<T[Key]> }
    : T;
```

The shortest form, and the cheapest. TypeScript maps arrays and tuples
through a homomorphic mapped type as it maps objects, so tuples are
kept. But it maps an array's elements as soon as the array is mapped,
so a type that refers to itself through an array never finishes:
`ReadonlyDeepMapped<Json>` fails with TS2589 ("Type instantiation is
excessively deep and possibly infinite"). Brands, constructors, maps,
sets, and dates fare as in alternative 2. Whether the function check
takes `never` or `never[]` for the parameters makes no difference to
any case here.

### 4. The chosen form without its check (`ReadonlyDeepUnguarded`)

The same results, with every object matched against `ReadonlyMap` and
`ReadonlySet` through `infer`: a quarter more instantiations.

### 5. `Map` and `Set` mapped like any object

Saves 2% of the instantiations, and `set`, `add`, `delete`, and
`clear` still compile on the result, which is-immutable-type rates
`Immutable`.

### 6. `Date` and `RegExp` mapped like any object

Saves no instantiations. A mapped `Date` keeps `setTime`, and the rule
rates it `Immutable`, so the one finding the rule should make about
such a type goes away.

### 7. More built-ins left as they are

The typed arrays and `DataView` (as `ArrayBufferView`), `WeakMap`, and
`WeakSet` change through their own methods too. Leaving them as they
are costs a tenth more instantiations on every object, for types that
plain data seldom holds, so they are mapped like any other class
instance: their elements and fields become read-only, and their
methods still run.

### 8. type-fest's `ReadonlyDeep` (5.10.0)

It makes the same choices for `Date`, `RegExp`, constructors, `Map`,
and `Set`. It also maps a type that refers to itself through a tuple,
which it rebuilds element by element, and a function with properties,
whose properties it makes read-only. But it turns `[string, number?]`
into `readonly [string, ...(number | undefined)[]]` and `[string?]`
into `readonly (string | undefined)[]`, it takes over twice the
instantiations and about twice the check time, and it would be a
dependency for one type.

## Type-checking cost

A type has no run time to measure. What it costs is the compiler's
work wherever it is used, which `tsc --extendedDiagnostics` reports:
the instantiation count, which is the same on every run, and the check
time, which is not (the table gives the median of five runs).

The corpus has 360 interfaces in six layers of 60, shaped like the
resources of an API. Each has an `id` (a string), a `count` (a
number), an optional `note` (`string | undefined`), `flags`
(`boolean[]`), `tags` (`string[]`), `meta` (`Record<string, string>`),
and an `info` object
(`{ name: string; list: number[]; when: string | null }`). Each in the
first five layers also refers to two interfaces of the next layer
through an array (`items`), an optional property (`one`), and a tuple
(`pair: [string, ...]`). A value of each first-layer interface, typed
as mutable, is assigned to its read-only form, which walks the whole
type. Each form sat in a file of its own.

| Form                              | Instantiations | Check time |
| --------------------------------- | -------------: | ---------: |
| Chosen                            |         58,778 |     0.15 s |
| 2. Array branch through `infer`   |         58,564 |     0.11 s |
| 3. One mapped type                |         49,177 |     0.09 s |
| 4. Without the check              |         73,336 |     0.16 s |
| 5. `Map` and `Set` as objects     |         57,425 |     0.14 s |
| 6. `Date` and `RegExp` as objects |         58,778 |     0.14 s |
| 7. More built-ins as they are     |         64,634 |     0.17 s |
| 8. type-fest 5.10.0               |        131,527 |     0.30 s |

TypeScript 6.0.3 on Node 26.13.1, macOS 26.6.2, Apple M1 Max,
2026-12-22, load average 3.4 to 5.2.

## Gotchas

- **Generic code.** `function freeze<T>(value: T): ReadonlyDeep<T>`
  cannot return `value`: TypeScript resolves the conditional type only
  for a known `T`, and reports TS2322. Take `ReadonlyDeep<T>` as the
  parameter, or map a concrete type.
- **A type that refers to itself through a fixed-length tuple**, such
  as `type List = [number, List] | []`, fails with TS2589: the mapped
  type maps a tuple's elements at once, as alternative 3 does an
  array's. Rebuilding the tuple element by element, as alternative 8
  does, would map it, at alternative 8's cost and with its changes to
  optional elements.
- **A long chain of distinct types.** Where a value of the mutable
  type is assigned to the read-only one, TypeScript compares the two
  level by level. A chain of 50 distinct nested interfaces passed and
  one of 60 failed with TS2321 ("Excessive stack depth comparing
  types"), with the chosen form and alternative 3 alike.
- **An interface that extends an array**, such as `RegExpMatchArray`,
  fails the array check and is mapped like an object: its elements and
  fields become read-only, but `push` still compiles.
- **A function with properties**, such as
  `{ (): void; count: number[] }`, is left as it is, properties and
  all, as any function is.
