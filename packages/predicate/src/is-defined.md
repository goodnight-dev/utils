# `isDefined`

> Test whether a value is defined — neither `undefined` nor `null`.
> `true` for every other value, including the falsy ones (`0`, `-0`,
> `NaN`, `0n`, `''`, `false`); `false` only for `undefined` and
> `null`. A type guard, so `array.filter(isDefined)` narrows
> `(T | undefined)[]` to `T[]`. This file is repo-only — it is never
> published to npm.

## Chosen implementation

```ts
export function isDefined<T>(value: T): value is NonNullable<T> {
  return value !== undefined && value !== null;
}
```

It is a **generic type guard**, not an `unknown` predicate like
`isRecord`. The caller already has a type — usually `T | undefined` or
`T | null` — and wants it back without the nullish members, so the
guard takes `T` and narrows to `NonNullable<T>`. That is what lets
`filter` pick the type-predicate overload: `values.filter(isDefined)`
on a `(number | undefined)[]` is typed `number[]` with no cast. (Since
TypeScript 5.5 an inline arrow such as `(v) => v !== undefined`
narrows too; `isDefined` is the named, reusable, point-free form of
that check.)

The check is **two strict comparisons**, one per value that
`NonNullable<T>` removes. That makes the runtime test and the type it
promises the same statement: whatever passes is exactly what the type
says is left. It is also the fastest of the correct candidates (see
Benchmarks), so there is no trade-off to make.

Two deliberate choices sit in that one line:

- **`null` counts as undefined.** "Defined" here means "not nullish":
  both `undefined` and `null` fail. That matches `NonNullable<T>`, and
  it is the behavior a `filter` call almost always wants. Some
  libraries use the name for an `undefined`-only check; this one does
  not, and the signature says so.
- **No loose equality.** `value != null` covers both values in one
  comparison, but it also matches `document.all` (alternative 1), and
  the repo's `eqeqeq` rule forbids it regardless.

## Alternatives considered

### 1. Loose equality (`value != null`)

```ts
return value != null;
```

The common idiom, and the reason ESLint's `eqeqeq` rule offers a
`null: 'ignore'` option. It agrees with the chosen implementation on
every value Node can produce, so it passes the parity test. It is
rejected on two counts:

- **`document.all`.** For legacy compatibility, the language makes
  `document.all == null` evaluate to `true` (the object carries the
  `[[IsHTMLDDA]]` slot). Its type is `HTMLAllCollection`, which is
  non-nullable, so a guard built on `!= null` would reject a value its
  own signature says should pass. The strict pair accepts it. Node has
  no `document.all`, so this edge cannot be exercised in the test
  suite; it is argued here rather than asserted.
- **Speed.** It is not the shortcut it looks like: ~1.1× slower than
  the strict pair on the corpus (see Benchmarks).

The repo's `eqeqeq` rule bans it, so the runnable copy carries a
disable comment.

### 2. `typeof value !== 'undefined' && value !== null`

```ts
return typeof value !== 'undefined' && value !== null;
```

The pre-ES5 form, from when the global `undefined` was writable and
comparing against it was unsafe. ES5 made the global non-writable, so
the hazard is gone. Correct across the corpus, but it shares the
`document.all` blind spot (`typeof document.all` is `'undefined'`) and
runs at the same speed as alternative 1 — ~1.1× slower than the chosen
implementation. Nothing in its favor.

### 3. Truthiness (`Boolean(value)`, the `filter(Boolean)` idiom)

```ts
return Boolean(value);
```

The shortcut people reach for when they write
`values.filter(Boolean)`. It is **wrong** for this job: it drops every
falsy value that is still defined — `0`, `-0`, `NaN`, `0n`, `''`, and
`false` — so `[0, 1, null].filter(Boolean)` loses the `0`. It also
does not narrow: `Boolean` is not declared as a type guard, so the
result keeps its nullish members in the type. Disqualified by
[`is-defined.alternatives.test.ts`](./is-defined.alternatives.test.ts),
which asserts it diverges from the oracle on `0`. Kept runnable as the
cautionary example.

## Benchmarks

Evidence for the claim above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-defined.alternatives.ts`](./is-defined.alternatives.ts); their
correctness is gated by
[`is-defined.alternatives.test.ts`](./is-defined.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-05, modules loaded natively (no Vite module runner), over the
shared corpus in [`predicate.fixtures.ts`](./predicate.fixtures.ts)
(`DEFINED_INPUTS`). Higher `hz` (operations per second over the
corpus) is better.

| Implementation              | hz (ops/s) |    RME | vs. chosen          |
| --------------------------- | ---------: | -----: | ------------------- |
| **chosen** (strict pair)    | 12,574,690 | ±0.08% | —                   |
| loose equality (`!= null`)  | 11,331,496 | ±0.09% | chosen 1.11× faster |
| `typeof` undefined + `null` | 11,306,718 | ±0.07% | chosen 1.11× faster |

Reading the table:

- **The gap is small but stable.** It held across repeated runs and
  with the bench order reversed, so it is not a first-position
  artifact.
- **The two alternatives tie with each other**, which fits a likely
  common cause: both `== null` and `typeof x === 'undefined'` have to
  honor `document.all`, so the engine cannot answer them by comparing
  against two constants. V8 tests an "undetectable" flag on the
  value's hidden class instead, which means loading it first. The
  strict pair is two identity comparisons against constants.
- **What it does not buy.** At this scale none of the three would show
  up in a profile; the speed is a tie-breaker. The reason to prefer
  the strict pair is that it tests exactly what its type promises.

## Gotchas

- **`null` fails too.** `isDefined(null)` is `false`. If you need to
  keep `null` and drop only `undefined`, write `value !== undefined`
  inline.
- **Falsy values pass.** `isDefined(0)`, `isDefined('')`, and
  `isDefined(false)` are all `true`. That is the point — use it in
  place of `filter(Boolean)` whenever `0`, `''`, or `false` are
  legitimate values.
- **Narrowing needs a nullable input type.** On an `unknown` value a
  `true` result narrows to `{}` (TypeScript's "any non-nullish
  value"), which is rarely useful on its own; follow it with a more
  specific predicate such as `isRecord`.
- **`document.all` is defined.** In a browser,
  `isDefined(document.all)` is `true`, matching its type, even though
  `document.all == null` is also `true`.
