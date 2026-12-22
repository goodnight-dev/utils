# `isIterable`

> Test whether a value satisfies the iterable protocol — a callable
> `Symbol.iterator`. `true` for arrays, strings, `Map`, `Set`, typed
> arrays, and generator objects; `false` for plain objects, `null`,
> and `undefined`. This file is repo-only — it is never published to
> npm.

## Chosen implementation

```ts
export function isIterable(
  value: unknown,
): value is Iterable<unknown> {
  if (value === null || value === undefined) {
    return false;
  }
  const target: object =
    typeof value === 'object' || typeof value === 'function'
      ? value
      : new Object(value);
  const members: IteratorMember = target;
  return typeof members[Symbol.iterator] === 'function';
}
```

It is a **type guard** (`value is Iterable<unknown>`), not a plain
`boolean` predicate: a `true` result narrows the value at the call
site, so it can be spread or driven with `for...of` without a cast.
That is the whole point of a predicate that takes `unknown`.

The iterable protocol is defined by one thing: a callable
`Symbol.iterator`. So the most direct question — "is
`value[Symbol.iterator]` a function?" — is also the implementation.
The `null`/`undefined` guard is mandatory because reading a property
off either throws. Two decisions shape the read.

**A primitive is read through its wrapper.** For a string, a number, a
boolean, a symbol, or a bigint, the member is read off
`new Object(value)`, the wrapper `for...of` reads through too. Reading
it straight off the primitive (alternative 3) gives the same answers
at a little over half the speed on primitives (see Benchmarks). An
object or a function is read as it is, which saves the call that
`Object(value)` makes for every value (alternative 1).

**No type assertion.** The value passes through two annotated locals:
`object`, which an object, a function, and a wrapper all are, and then
an interface whose one member is optional, which TypeScript lets any
`object` take. Nothing the checker cannot prove is asserted.

The correctness point that matters most: **strings are iterable.**
`isIterable('hello')` is `true` — a string carries
`String.prototype[Symbol.iterator]` and works in `for...of` and
spread. The tempting `typeof value === 'object'` narrowing
(alternative 2 below) silently drops every string, which is why it is
disqualified rather than merely slower.

## Alternatives considered

### 1. `Symbol.iterator in Object(value)`

```ts
return Symbol.iterator in Object(value);
```

Correct and pleasingly terse: `Object(x)` boxes a primitive into its
wrapper (so `Object('hello')` is a `String` object that carries
`Symbol.iterator`) and turns `null`/`undefined` into a fresh `{}` that
does not — so it needs no explicit guard and agrees with the chosen
implementation across the whole corpus. Rejected on cost: it calls
`Object` for every value, objects included, where the chosen form
reads an object as it is, and `in` on a primitive's wrapper is slower
than the chosen read off it: the chosen form is about 1.5× faster on
the corpus (see Benchmarks).

### 2. Object-type guard

```ts
return (
  typeof value === 'object' &&
  value !== null &&
  Symbol.iterator in value
);
```

The intuitive shape — "only objects are iterable, so narrow to a
non-null object, then use `in`." It is **wrong**:
`typeof 'hello' === 'string'`, not `'object'`, so it reports every
string as non-iterable, contradicting the language. Disqualified by
[`is-iterable.alternatives.test.ts`](./is-iterable.alternatives.test.ts),
which asserts it diverges from the oracle on strings. Kept runnable as
the cautionary example, never a candidate.

### 3. The member read straight off every value

```ts
if (value === null || value === undefined) {
  return false;
}
const members: IteratorMember = value;
return typeof members[Symbol.iterator] === 'function';
```

Every value but `null` and `undefined` can be property-accessed
directly, a primitive through its prototype, so this needs no wrapper
and agrees with the chosen implementation across the whole corpus. It
was the chosen implementation, written with a type assertion in place
of the annotated local, which compiles to the same JavaScript, until
the benchmark was split by kind. Over the mixed corpus alone it was
the fastest correct form against alternative 1, the one rival then
measured. Split by kind, it leads on objects by the chosen form's
`typeof` tests, about 5%, and runs at a little over half the chosen
form's speed on primitives, so the chosen form is about 1.4× faster on
the corpus. Rejected on that benchmark.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-iterable.alternatives.ts`](./is-iterable.alternatives.ts); their
correctness is gated by
[`is-iterable.alternatives.test.ts`](./is-iterable.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-22, modules loaded natively (no Vite module runner), over
`ITERABLE_INPUTS` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts) and its objects and
primitives taken apart. The load average stayed between 2.9 and 4.2.
Each figure is the median of ten runs of the bench file, five in each
task order, and each ratio the median of the ten runs' ratios. Higher
`hz` (passes over the inputs per second) is better.

Over the corpus:

| Implementation                      | hz (median) | vs. chosen          |
| ----------------------------------- | ----------: | ------------------- |
| **chosen** (wrapper for primitives) |   5,244,880 | —                   |
| direct read off every value         |   3,780,594 | chosen 1.39× faster |
| `Symbol.iterator in Object(value)`  |   3,450,410 | chosen 1.51× faster |

Over its objects (the array, the `Map` and the `Set`, the generator
object, the custom iterable, the plain object, the date, and the
function):

| Implementation                      | hz (median) | vs. chosen               |
| ----------------------------------- | ----------: | ------------------------ |
| direct read off every value         |  10,454,451 | 1.05× faster than chosen |
| **chosen** (wrapper for primitives) |   9,915,105 | —                        |
| `Symbol.iterator in Object(value)`  |   6,191,536 | chosen 1.59× faster      |

Over its primitives (the two strings, the number, and the boolean):

| Implementation                      | hz (median) | vs. chosen          |
| ----------------------------------- | ----------: | ------------------- |
| **chosen** (wrapper for primitives) |  11,486,580 | —                   |
| `Symbol.iterator in Object(value)`  |   9,553,771 | chosen 1.20× faster |
| direct read off every value         |   6,436,865 | chosen 1.79× faster |

Reading the tables:

- Over the corpus, which mixes kinds as a guard over `unknown` sees
  them, the chosen form is the fastest correct one: it reads an object
  as the direct read does, within about 5%, and a primitive through
  its wrapper, faster than either alternative reads one.
- On objects alone, the direct read is ahead by the chosen form's
  `typeof` tests, and `Object(value)` is behind by its call.
- On primitives alone, the direct read is a little over half as fast:
  reading the member off the wrapper is the faster path in V8, as
  `isAsyncIterable`'s benchmark found for `Symbol.asyncIterator`.
  `Object(value)` reads through a wrapper too, but tests the member
  with `in` rather than reading it, and is behind by that.
- The direct read is the same JavaScript as the type assertion it was
  written with. In ten runs of a version of this benchmark that held
  both, they were within 0.4% of each other over the corpus, its
  objects, and its primitives.

## Gotchas

- **Strings are iterable**, so `isIterable('hello')` is `true`; so are
  typed arrays and generator objects. Only a `typeof === 'object'`
  shortcut would claim otherwise, and it would be wrong.
- **An iterator is not necessarily an iterable**, but the built-ins
  are both: a generator object returned by `gen()` has a
  `Symbol.iterator` that returns itself, so it passes.
- `null` and `undefined` are the only values that need guarding —
  reading a property off them throws. Every other non-iterable
  (numbers, booleans, symbols, plain objects) can be read safely and
  is `false`.
- This is a **structural** check: it confirms a callable
  `Symbol.iterator`, but does not call it or validate what it yields.
  A value whose `Symbol.iterator` is not a function (e.g.
  `{ [Symbol.iterator]: 42 }`) is correctly `false`.
