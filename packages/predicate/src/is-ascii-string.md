# `isAsciiString`

> Test whether a value is a string made up entirely of ASCII
> characters (every code point U+0000–U+007F). Unicode-aware via the
> `u` flag, so an astral-plane character — a single non-ASCII code
> point — correctly fails.

## Chosen implementation

```ts
const ASCII_PATTERN = /^\p{ASCII}*$/u;

declare const asciiBrand: unique symbol;

export type AsciiString = string & { readonly [asciiBrand]: true };

export function isAsciiString(value: unknown): value is AsciiString {
  return typeof value === 'string' && ASCII_PATTERN.test(value);
}
```

A regex — which is the surprise. `camelCase` and `snakeCase` both
rejected regex in favor of a hand-rolled loop, and
[CONTRIBUTING §1](../../../CONTRIBUTING.md#1-the-safest-most-performant-implementation-wins)
calls regex "a last resort." But §1's actual rule is _the fastest
correct implementation wins, measured rather than assumed_, and here
the measurement inverts the usual answer: V8's regex engine classifies
ASCII faster than a per-character `charCodeAt` loop (~1.5× on the
corpus; see Benchmarks). So this time the loop is the candidate being
rejected.

Two properties make the regex the right call rather than a footgun:

- **It is the fastest of the correct candidates** (§1). The
  hand-rolled loop — the shape the string functions chose — is ~1.5×
  slower here because the regex engine runs in optimized native code
  while the loop pays per-character interpreter overhead.
- **It is ReDoS-safe.** `^\p{ASCII}*$` is a single character class
  with one `*` between anchors: every prefix has exactly one match
  path, so there is nothing to backtrack into and the match is linear
  in the input length. Even the give-back when a late character turns
  out non-ASCII is linear, not exponential — categorically unlike the
  `(a+)+` family that causes catastrophic backtracking. Adversarial
  input cannot push it past O(n). It carries no `g` flag, so the
  shared module-level instance is stateless and safe to reuse.

That second property is why this is a defensible exception rather than
a slippery slope: a regex earns "chosen" status only when it is both
the measured winner **and** provably safe. The benchmark and this
safety check are exactly the tools that let us claim both.

### `unknown` in, a branded string out

Like the package's other predicates, `isAsciiString` takes `unknown`
and is a **type guard**, so a caller holding an unvalidated value
(parsed JSON, a query parameter) gets the string check and the ASCII
check in one call, and a `true` result narrows the value without a
cast. Taking `string` instead pushed the `typeof` check onto every
caller that did not already have one.

The guard narrows to `AsciiString`, a branded `string`, rather than to
plain `string`. A type predicate narrows in _both_ branches, and a
refinement predicate cannot afford that with an unbranded target:

```ts
declare const value: string | number;

if (!isAsciiString(value)) {
  // With `value is string`, TypeScript would narrow this to `number` and be
  // wrong for 'café'. With `value is AsciiString`, it stays `string | number`.
}
```

The brand is what keeps the `false` branch sound: a plain `string` is
not an `AsciiString`, so failing the check removes nothing from the
type. In the `true` branch the brand is a bonus: an `AsciiString`
records that the check passed, so a function can require one
(`(id: AsciiString) => …`) and push validation to its callers. The
brand's key is a `declare const … unique symbol` that is never defined
and never exported, so it costs nothing at runtime and cannot be
produced by accident; outside the module only the guard (or a
deliberate cast) yields an `AsciiString`. Everywhere a `string` is
expected, an `AsciiString` still fits.

The `typeof value === 'string'` check is load-bearing at runtime, not
just for the type system: `RegExp#test` converts its argument to a
string, so the bare regex reports `null`, `undefined`, and `42` as
ASCII strings (alternative 3 below). It is also the cheapest exit for
every non-string input.

## Alternatives considered

Every correct candidate carries the same `typeof value === 'string'`
guard as the chosen implementation, so the comparison below is between
the string scans.

### 1. Hand-rolled `charCodeAt` loop

```ts
for (let i = 0; i < value.length; i++) {
  if (value.charCodeAt(i) > 0x7f) return false;
}
return true;
```

The shape `camelCase` / `snakeCase` use. Correct, code-unit based (so
a surrogate half is caught for free), and it bails on the first
non-ASCII unit. Rejected only because it is ~1.5× slower than the
regex on the corpus. Caching `value.length` in a local (a `while`
variant) makes no measurable difference — V8 already treats string
length as immutable, which also lays the original "precomputed length
is faster" hypothesis to rest.

### 2. `Array.from` + `every`

```ts
Array.from(value).every((char) => char.charCodeAt(0) <= 0x7f);
```

Iterates by code point, but allocates an array of one-character
strings plus a closure per call — ~7× slower than the regex. Rejected.

### 3. The regex without the `typeof` guard (disqualified)

```ts
return /^\p{ASCII}*$/u.test(String(value));
```

The previous implementation, which took a `string`, with only its
parameter widened. `RegExp#test` performs the `String(value)`
conversion implicitly, so `null`, `undefined`, `42`, `true`, `{}`, and
`['abc']` are tested as `'null'`, `'undefined'`, `'42'`, `'true'`,
`'[object Object]'`, and `'abc'` — all ASCII — and pass. (A symbol
makes `test` throw instead.) Disqualified on correctness by the parity
test, so it is not benchmarked. This is also why widening the
parameter needed the guard: a JavaScript caller who passed a
non-string to the old `string`-typed function got this behavior.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-ascii-string.alternatives.ts`](./is-ascii-string.alternatives.ts);
their correctness is gated by
[`is-ascii-string.alternatives.test.ts`](./is-ascii-string.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-05, modules loaded natively (no Vite module runner), over
`ASCII_INPUTS` in [`predicate.fixtures.ts`](./predicate.fixtures.ts).
Higher `hz` (operations per second over the corpus) is better.

| Implementation                | hz (ops/s) |    RME | vs. chosen          |
| ----------------------------- | ---------: | -----: | ------------------- |
| **chosen** (ReDoS-safe regex) |  1,652,837 | ±0.19% | —                   |
| `for` loop (`charCodeAt`)     |  1,115,738 | ±0.11% | chosen 1.48× faster |
| `while` loop (cached length)  |  1,109,666 | ±0.09% | chosen 1.49× faster |
| spread + `every`              |    229,754 | ±0.20% | chosen 7.19× faster |

Reading the table:

- The regex wins, the two loop forms tie (length caching is a no-op;
  they trade places between runs), and spread trails badly.
- **Corpus change.** `ASCII_INPUTS` is the string corpus plus eight
  non-string values, so these numbers are not comparable with tables
  from before the parameter was widened. The non-strings exit at the
  `typeof` guard in every candidate, which adds the same small cost to
  each and narrows the ratios slightly (the previous table, over the
  strings alone, put the loop gap at 1.53×).
- **Workload caveat.** The regex's edge comes from long, mostly-ASCII
  inputs where the loop cannot early-exit. For inputs that are usually
  non-ASCII near the start, the loop's early bail would narrow or
  close the gap. The corpus reflects the common case — validating a
  string that is expected to be ASCII — where the whole string is
  scanned.

## Gotchas

- Code-point based via the `u` flag: an astral character is one
  non-ASCII code point and fails. The loop alternative is code-unit
  based but agrees — a surrogate half is also above `0x7f`.
- The empty string is `true` (`^$` matches zero ASCII characters).
- A `String` wrapper object (`new String('abc')`) is `false`: it is an
  object, not a string primitive, matching what `typeof` and the
  `AsciiString` type say.
- The brand is type-only. It survives assignment and passing within
  the type system, but anything that produces a new string (`slice`,
  concatenation, `JSON.parse`) returns a plain `string` that has to
  pass the check again.
- `array.filter(isAsciiString)` yields `AsciiString[]`. That is
  assignable to `string[]`, but pushing a plain string into the
  filtered array is a type error; widen it explicitly
  (`const names: string[] = …`) if it will be mutated.
- ReDoS safety is a property of _this_ pattern's shape. If it is ever
  generalized (alternation, nested quantifiers, a backreference),
  re-verify linearity — that is the point at which a regex predicate
  could become unsafe.
