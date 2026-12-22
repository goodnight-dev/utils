# `isRecordOf`

> Test whether a value is a record, a plain object as `isRecord`
> defines one, whose every value passes a type guard of the caller's.
> A `Map`, a `Date`, and any other object with a custom prototype are
> `false`, whatever they hold. This file is repo-only — it is never
> published to npm.

## Chosen implementation

```ts
export function isRecordOf<T>(
  value: unknown,
  isValue: (item: unknown) => item is T,
): value is Readonly<Record<string, T>> {
  return (
    isRecord(value) &&
    Object.values(value).every((item) => isValue(item))
  );
}
```

Three decisions shape it.

**A record, as `isRecord` says.** Only an object whose prototype is
`Object.prototype` or `null` passes, so a `Map`, a `Date`, a class
instance, and an array are `false` before their contents are read. A
looser object test (alternative 4) lets a `Map` through: it keeps its
entries out of its own properties, so it has no values to fail.

**The values `Object.values` lists.** Those are the values under the
record's own enumerable string keys. A symbol key, a non-enumerable
property, and an inherited property are not read, and a getter is
called.

**`Object.values` and `every`.** The array `Object.values` builds has
no holes, so `every`, which skips holes, reads each value. Reading
values one key at a time ran about 26 times slower over the corpus
(alternatives 2 and 3), and a `for...of` loop over the same array ran
about 4% slower than `every` (see Benchmarks).

## Alternatives considered

### 1. A `for...of` loop over `Object.values`

```ts
for (const item of Object.values(value)) {
  if (!isValue(item)) {
    return false;
  }
}
return true;
```

- Correct. Rejected on speed: about 4% slower than `every` over the
  same array, in nine runs of ten.

### 2. `Object.keys` and a read under each key

```ts
for (const key of Object.keys(value)) {
  if (!isValue(value[key])) {
    return false;
  }
}
return true;
```

- Correct: the keys are the same own enumerable string keys.
  `unicorn/prefer-object-iterable-methods` asks for `Object.values` in
  its place. Rejected on speed: reading under each key ran about 26
  times slower over the corpus than reading the values `Object.values`
  lists.

### 3. `for...in` with `Object.hasOwn`

```ts
for (const key in value) {
  if (Object.hasOwn(value, key) && !isValue(value[key])) {
    return false;
  }
}
return true;
```

- Builds no array, but `for...in` also lists an inherited enumerable
  key, so it needs `Object.hasOwn` to be correct. Rejected on speed:
  slower still than `Object.keys`.

### 4. A looser object test

```ts
if (
  typeof value !== 'object' ||
  value === null ||
  Array.isArray(value)
) {
  return false;
}
```

- The usual object test in place of `isRecord`. **Disqualified**: a
  `Map`, a `Date`, and an object with another prototype pass when
  their own values do, and a `Map` has none to fail. The parity test
  shows the divergence.

### 5. A guard that makes a guard

- `recordOf(isString)` would return a guard rather than answer. See
  `isArrayOf`'s notes, alternative 4: the API review before 1.0
  settles the shape for both.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-record-of.alternatives.ts`](./is-record-of.alternatives.ts);
their correctness is gated by
[`is-record-of.alternatives.test.ts`](./is-record-of.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively (no Vite module runner), over
`RECORD_OF_INPUTS` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts), checked with its
`isString` guard. Other work kept the load average between 8 and 55,
so each figure is the median of ten runs of the bench file, five in
each task order. Higher `hz` (passes over the inputs per second) is
better.

| Implementation                           | hz (median) | vs. chosen          |
| ---------------------------------------- | ----------: | ------------------- |
| **chosen** (`Object.values` and `every`) |     167,141 | —                   |
| `Object.values` and `for...of`           |     161,338 | chosen 1.04× faster |
| `Object.keys` and a read under each key  |       6,465 | chosen 25.9× faster |
| `for...in` with `Object.hasOwn`          |       5,538 | chosen 30.2× faster |

For reference only, the disqualified looser object test: 161,102 `hz`
against the chosen form's 167,157 in the same runs, chosen 1.04×
faster.

Reading the table:

- `every` led the `for...of` loop over the same array in nine of the
  ten runs; the loop was ahead by 1.2% in the tenth.
- Reading one key at a time was about 26 and 30 times slower. The
  corpus's two long records, of a thousand values each, hold most of
  its values, so most of that gap is theirs.

## Gotchas

- **Only own enumerable string keys are read.** A value under a symbol
  key, a non-enumerable property, and an inherited property are not
  checked.
- **A getter is called**, as `Object.values` reads each value.
- **`Object.values` reads every value before the first check.** A long
  record whose first value fails still builds the whole array, a cost
  `every` saves only in the checks after the failure.
- **An empty record passes**, as an empty array passes `isArrayOf`.
- **The narrowed type is read-only.** Copy the record to write to it.
