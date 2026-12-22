# `isOneOf`

> Test whether a value is one of a list of allowed values, compared as
> `Array.prototype.includes` compares them: `NaN` matches `NaN`, and
> `-0` matches `0`. It takes a value of any type with no cast, and a
> `true` result narrows it to the allowed values' type. This file is
> repo-only — it is never published to npm.

## Chosen implementation

```ts
export function isOneOf<const T extends readonly unknown[]>(
  value: unknown,
  allowed: T,
): value is T[number] {
  const items: readonly unknown[] = allowed;
  return items.includes(value);
}
```

Three decisions shape it.

**`includes`, as it compares.** `includes` compares with
SameValueZero: `NaN` matches `NaN`, which `===` and so `indexOf` miss
(alternative 1), and `-0` matches `0`, which `Object.is` tells apart
(alternative 2). A list of allowed values is a set of answers, and
`includes` is the comparison a reader expects of one.

**No cast at the call site.** `ReadonlyArray<T>.includes` takes only a
`T`, so `MODES.includes(value)` on a value typed `unknown` does not
compile, and code usually widens the list with a cast to call it. The
guard passes the list through a local annotated `readonly unknown[]`,
which takes any value, with no assertion.

**Literal types kept.** The type parameter is `const`, so a list
written in the call keeps its literal types:
`isOneOf(value, ['fast', 'safe'])` narrows to `'fast' | 'safe'`, not
to `string`, with no `as const`.

## Alternatives considered

### 1. `indexOf`

```ts
return allowed.indexOf(value) !== -1;
```

- **Disqualified**: `indexOf` compares with `===`, so an allowed `NaN`
  is never found. The parity test shows the divergence.

### 2. `some` with `Object.is`

```ts
return allowed.some((item) => Object.is(item, value));
```

- **Disqualified**: `Object.is(-0, 0)` is `false`, so `-0` is not one
  of `[0]`, where `includes` says it is.

### 3. A loop with `===` and a `NaN` test

```ts
const isNotANumber = Number.isNaN(value);
for (const item of allowed) {
  if (item === value || (isNotANumber && Number.isNaN(item))) {
    return true;
  }
}
return false;
```

- Correct: it is what `includes` does inside. Rejected on speed:
  `includes` ran 2.1 times as fast over a short list, and 4.3 times
  over a long one.

### 4. A `Set` built for each call

```ts
return new Set(allowed).has(value);
```

- Correct: a `Set` compares as `includes` does. Building it walks the
  whole list and allocates, and a single call uses it once, so it
  cannot pay for itself: `includes` ran 8.6 times as fast over a short
  list, and 34 times over a list of a thousand. A caller that tests
  many values against one long list can build its own `Set` and call
  `has`.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-one-of.alternatives.ts`](./is-one-of.alternatives.ts); their
correctness is gated by
[`is-one-of.alternatives.test.ts`](./is-one-of.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively (no Vite module runner), over
`ONE_OF_INPUTS` in [`predicate.fixtures.ts`](./predicate.fixtures.ts).
Other work kept the load average between 6 and 17, so each figure is
the median of ten runs of the bench file, five in each task order.
Higher `hz` (passes over the inputs per second) is better.

Against `ONE_OF_ALLOWED`, five values:

| Implementation            | hz (median) | vs. chosen          |
| ------------------------- | ----------: | ------------------- |
| **chosen** (`includes`)   |   7,120,977 | —                   |
| loop with `===` and `NaN` |   3,330,570 | chosen 2.14× faster |
| `Set` built for each call |     824,370 | chosen 8.64× faster |

Against `LONG_ONE_OF_ALLOWED`, a thousand strings:

| Implementation            | hz (median) | vs. chosen          |
| ------------------------- | ----------: | ------------------- |
| **chosen** (`includes`)   |     112,660 | —                   |
| loop with `===` and `NaN` |      26,302 | chosen 4.28× faster |
| `Set` built for each call |       3,301 | chosen 34.1× faster |

For reference only, against the short list, the disqualified forms:
`indexOf` at 6,650,791 `hz` and `some` with `Object.is` at 4,120,645,
against the chosen form's 7,049,585 in the same runs.

Reading the tables:

- `includes` led each form in each of the ten runs. The loop falls
  further behind as the list grows, from about 2 times to about 4.
- A `Set` built for one lookup does not pay for itself, short list or
  long: building it costs more than the scan it would save.

## Gotchas

- **`NaN` and `-0`.** `isOneOf(NaN, [NaN])` and `isOneOf(-0, [0])` are
  both `true`, as `includes` has them.
- **Identity for objects.** An object or array is allowed only if the
  very same one is in the list: `isOneOf(['a'], [['a']])` is `false`.
- **The list is read whole for a value that is not in it.** For many
  values against one long list, build a `Set` once and call `has`.
- **An empty list allows nothing**, and its type narrows the value to
  `never`.
