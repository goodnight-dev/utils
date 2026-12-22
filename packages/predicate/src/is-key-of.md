# `isKeyOf`

> Test whether a value is a string that names one of an object's own
> properties. Inherited names do not count: `'toString'` and
> `'constructor'` are not keys of `{}`, though the `in` operator says
> they are. A `true` result narrows the value to the object's keys, so
> it can index the object without a cast. This file is repo-only — it
> is never published to npm.

## Chosen implementation

```ts
export function isKeyOf<T extends object>(
  value: unknown,
  object: T,
): value is `${Extract<keyof T, number | string>}` {
  return (
    typeof value === 'string' &&
    Object.prototype.hasOwnProperty.call(object, value)
  );
}
```

Four decisions shape it.

**Own properties only.** A key that reads a value the object holds,
not one it inherits: `in` also finds `'toString'`, `'constructor'`,
and `'__proto__'` on any plain object (alternative 2). An own key that
is not enumerable counts, which `Object.keys` leaves out (alternative
3).

**`hasOwnProperty.call`, not `Object.hasOwn`.** For an object and a
string key the two answer alike. `Object.hasOwn` is the newer form and
the one `prefer-object-has-own` asks for, but
`Object.prototype.hasOwnProperty.call` ran about 1.26 times as fast,
in every run (alternative 1, and see Benchmarks), so it ships with an
override that says so.

**Only a string passes.** A key read from input arrives as a string,
and the narrowed type is a union of strings, so a number or a symbol
is `false`, though either could name an own property.

**The keys as strings, numeric ones included.** TypeScript types a
numeric key such as `1` as the number `1`, while at run time it is the
string `'1'`, and `isKeyOf('1', { 1: 'one' })` is `true`. The guard
narrows to each key as a template literal, so a numeric key becomes
`'1'`. `Extract<keyof T, string>`, the shorter form, drops numeric
keys, so for `{ 1: 'one', two: 'two' }` a `true` result for `'1'`
would narrow to `'two'`, a value it is not.

## Alternatives considered

### 1. `Object.hasOwn`

```ts
return typeof value === 'string' && Object.hasOwn(object, value);
```

- Correct, and the form `prefer-object-has-own` asks for. Rejected on
  speed: `hasOwnProperty.call` ran about 1.26 times as fast, in each
  of the ten runs.

### 2. The `in` operator

```ts
return typeof value === 'string' && value in object;
```

- **Disqualified**: `in` also finds a name the object inherits, so
  `'toString'` and `'constructor'` pass as keys of any plain object.
  The parity test shows the divergence.

### 3. `Object.keys` and `includes`

```ts
return (
  typeof value === 'string' && Object.keys(object).includes(value)
);
```

- **Disqualified**: `Object.keys` lists only the enumerable keys, so
  an own key defined as not enumerable fails, and it builds the list
  of keys for every call.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-key-of.alternatives.ts`](./is-key-of.alternatives.ts); their
correctness is gated by
[`is-key-of.alternatives.test.ts`](./is-key-of.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively (no Vite module runner), over
`KEY_OF_INPUTS` against `KEY_OF_OBJECT` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts). The load average
stayed between 4 and 7; each figure is the median of ten runs of the
bench file, five in each task order. Higher `hz` (passes over the
inputs per second) is better.

| Implementation                     | hz (median) | vs. chosen          |
| ---------------------------------- | ----------: | ------------------- |
| **chosen** (`hasOwnProperty.call`) |   8,118,020 | —                   |
| `Object.hasOwn`                    |   6,431,651 | chosen 1.26× faster |

For reference only, the disqualified forms: `in` at 6,592,311 `hz` and
`Object.keys` with `includes` at 1,537,290, against the chosen form's
8,120,389 in the same runs.

Reading the table:

- `hasOwnProperty.call` led `Object.hasOwn` by 1.24 to 1.27 times in
  each of the ten runs, and by 1.26 in an earlier set of ten under a
  heavier load. The two answer alike, so the faster one ships.
- `Object.keys` builds the list of keys for each call, which shows: it
  ran about a fifth as fast.

## Gotchas

- **Inherited names fail.** `isKeyOf('toString', {})` is `false`. For
  a name that may come from the prototype, use `in` and accept what it
  finds.
- **A key that is not enumerable passes**, as `Object.hasOwn` reports
  it, though `Object.keys` leaves it out.
- **Only a string passes.** A number such as `1` is `false`, though
  `'1'` names the same property; a symbol key is never one.
- **A `Map`'s entries are not its keys.**
  `isKeyOf('a', new Map([['a', 1]]))` is `false`: the entries live
  outside the map's own properties.
