# `isArrayOf`

> Test whether a value is an array whose every element passes a type
> guard of the caller's. Every index is checked, holes included: a
> hole reads as `undefined`, so `[, 'a']` is not an array of strings.
> This file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export function isArrayOf<T>(
  value: unknown,
  isItem: (item: unknown) => item is T,
): value is readonly T[] {
  if (!Array.isArray(value)) {
    return false;
  }
  const items: readonly unknown[] = value;
  return items.findIndex((item) => !isItem(item)) === -1;
}
```

Four decisions shape it.

**Holes are read, as `undefined`.** A sparse array has no element at a
hole, and the array methods disagree on what to do there: `every`,
`some`, `forEach`, `filter`, and `map` skip it, while `findIndex`,
`find`, `includes`, and the array iterator behind `for...of` read it
as `undefined`. Skipping a hole would let `[, 'a']` pass as an array
of strings though `value[0]` is `undefined`, so the guard reads every
index from `0` to `length - 1`, and a hole meets `isItem` as any
`undefined` does.

**`findIndex` for the first element that fails.** `findIndex` reads
holes, stops at the first element whose callback returns `true`, and
ran about 5% faster than a `for...of` loop over the corpus, in every
run (see Benchmarks). `unicorn/prefer-array-some` asks for `some` in
its place, which would skip a hole, so the call carries an override
that says so.

**No `any`.** `Array.isArray` narrows `unknown` to `any[]`. The array
passes through a local annotated `readonly unknown[]`, so each element
reaches `isItem` as `unknown`, with no `any` and no type assertion.

**The value first, then the guard.** Every predicate here takes the
value first, and so does this one. A `true` result narrows the value
to `readonly T[]`, as this package's types are read-only: the guard
vouches for what the array holds when it is checked, and a caller who
writes to the array copies it first (`[...value]`).

## Alternatives considered

### 1. `every`

```ts
return Array.isArray(value) && value.every((item) => isItem(item));
```

- The check most code writes by hand. **Disqualified**: `every` skips
  a hole, so `[, 'a']` passes as an array of strings. The parity test
  shows the divergence. It was also slower, 1.23 times as slow as
  `findIndex` over the corpus, measured for reference.

### 2. A `for...of` loop

```ts
for (const item of items) {
  if (!isItem(item)) {
    return false;
  }
}
return true;
```

- Correct: the array iterator reads a hole as `undefined`. The form
  the lint rules ask for, with no override. Rejected on speed:
  `findIndex` led it by about 5% over the corpus, in every run.

### 3. An index loop

```ts
for (let index = 0; index < items.length; index++) {
  if (!isItem(items[index])) {
    return false;
  }
}
return true;
```

- Correct, for the same reason. As fast as `for...of`, so slower than
  `findIndex`, and it needs overrides for `prefer-for-of` and
  `unicorn/no-for-loop`. Rejected.

### 4. A guard that makes a guard

```ts
const isStringArray = arrayOf(isString);
isStringArray(value);
arrayOf(recordOf(isString))(value); // nests
```

- A curried form returns a guard instead of answering, so it nests
  without a wrapper function. Every predicate in this package takes
  the value first, and a guard over `unknown` is the shape a caller
  passes to `filter` or to another guard either way:
  `isArrayOf(value, (item): item is X => isRecordOf(item, isX))` nests
  as well, at the cost of a line. The API review before 1.0 settles
  which shape the package keeps; this file keeps the shape the issue
  asked for.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-array-of.alternatives.ts`](./is-array-of.alternatives.ts); their
correctness is gated by
[`is-array-of.alternatives.test.ts`](./is-array-of.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively (no Vite module runner), over
`ARRAY_OF_INPUTS` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts), checked with its
`isString` guard. Other work kept the load average between 8 and 55,
so each figure is the median of ten runs of the bench file, five in
each task order. Higher `hz` (passes over the inputs per second) is
better.

| Implementation           | hz (median) | vs. chosen          |
| ------------------------ | ----------: | ------------------- |
| **chosen** (`findIndex`) |     664,509 | —                   |
| `for...of`               |     634,921 | chosen 1.05× faster |
| index loop               |     631,304 | chosen 1.05× faster |

For reference only, the disqualified `every`: 541,274 `hz` against the
chosen form's 666,268 in the same runs, chosen 1.23× faster.

Reading the table:

- `findIndex` led in each of the ten runs: by 3.6% to 6.3% over
  `for...of`, and by 3.2% to 8.3% over the index loop. The two loops
  are a tie with each other.
- The corpus's two long arrays, of a thousand strings each, hold most
  of its elements, so the figures mostly measure the walk over an
  array, not the call.

## Gotchas

- **A hole is `undefined`.** `isArrayOf([, 'a'], isString)` is
  `false`, and with a guard that accepts `undefined` a sparse array
  passes.
- **The guard runs in order and stops at the first failure.** The
  elements after it are not checked, so a guard with side effects sees
  only the elements up to and including the first that fails.
- **Only an array passes.** An array-like object, a typed array, a
  `Set`, and `arguments` are `false`, as `Array.isArray` says. An
  array from another realm passes, as it does for `Array.isArray`.
- **Only the elements are checked.** A property that is not an index
  is not read.
- **The narrowed type is read-only.** Copy the array to write to it.
