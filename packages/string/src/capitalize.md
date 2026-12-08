# `capitalize`

> Uppercase the first character of a string and lowercase the rest.
> (Same semantics as lodash `capitalize`; for upper-first-only see a
> future `upperFirst`.)

## Chosen implementation

```ts
export function capitalize(value: string): string {
  const [first = ''] = value;
  return (
    first.toUpperCase() + value.slice(first.length).toLowerCase()
  );
}
```

Why this one:

- **The first character is a code point, not a code unit.**
  Destructuring a string runs its iterator, which yields whole code
  points, so a letter outside the Basic Multilingual Plane (BMP) —
  stored as a surrogate pair, two UTF-16 code units — comes out as one
  character. `first.length` is then `1` or `2`, and the rest of the
  string starts right after it.
- **No regex** — no pattern compilation or engine invocation.
- **Unicode-correct casing.** `toUpperCase` / `toLowerCase` apply the
  default Unicode case mappings, so `é`, Cyrillic, Greek, and the
  cased scripts above U+FFFF (Deseret, Osage, Adlam, …) are all
  handled. This is the "safe / bomb-proof" requirement.
- **Empty string falls out for free.** `''` yields no code points, so
  `first` takes its `''` default, `''.slice(0)` is `''`, and the
  result is `''` with no branch.
- **The fastest correct candidate** — tied with a hand-rolled
  surrogate-pair check (see [Benchmarks](#benchmarks)). Between the
  two, destructuring wins on having no UTF-16 decoding of its own to
  get wrong.

## The astral-plane bug (up to 0.6.0)

Up to `0.6.0`, the implementation was:

```ts
return value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
```

`charAt(0)` returns one UTF-16 code unit. For a first letter outside
the BMP, that is only the high surrogate of the pair. Uppercasing a
lone surrogate is a no-op, and concatenation rejoins the two halves,
so the letter came back unchanged: `capitalize('𐐼𐐯𐑅𐐨𐑉𐐯𐐻')` returned
its input instead of `'𐐔𐐯𐑅𐐨𐑉𐐯𐐻'`. Nothing was corrupted — the
remainder was still lowercased correctly — the first letter was simply
never capitalized.

Earlier versions of these notes accepted this as a code-unit-level
gotcha, illustrated with `𝒜` (U+1D49C MATHEMATICAL SCRIPT CAPITAL A).
That example hid the bug: `𝒜` has no case mapping, so it behaves the
same either way. Scripts with real upper/lowercase pairs above U+FFFF
— Deseret, Osage, Adlam, Old Hungarian, Warang Citi, Medefaidrin — do
not. The shared corpus had no such letter, so no test caught it; it
now carries one (`'𐐼𐐯𐑅𐐨𐑉𐐯𐐻 alphabet'`), which also widens the parity
gates for `camelCase`, `snakeCase`, and `kebabCase`.

## Alternatives considered

### 1. `charAt(0)` (the implementation up to 0.6.0)

```ts
value.charAt(0).toUpperCase() + value.slice(1).toLowerCase();
```

- The fastest candidate measured — about 2% ahead of the chosen
  implementation.
- **Incorrect:** skips every cased first letter outside the BMP, as
  described above. Kept runnable in
  [`capitalize.alternatives.ts`](./capitalize.alternatives.ts) as a
  reference-only candidate to price the fix; the parity test asserts
  it diverges. Rejected — speed never overrides correctness.

### 2. `codePointAt(0)` range check

```ts
const firstLength = (value.codePointAt(0) ?? 0) > 0xffff ? 2 : 1;
return (
  value.slice(0, firstLength).toUpperCase() +
  value.slice(firstLength).toLowerCase()
);
```

- Correct: `codePointAt` only reports a code point above U+FFFF for a
  well-formed pair, so a lone surrogate stays a one-unit character.
- The obvious fix, and the first one written — but measured about 6%
  slower than destructuring. Rejected on the benchmark.

### 3. Surrogate-pair bit masks

```ts
const firstLength =
  (value.charCodeAt(0) & 0xfc00) === 0xd800 &&
  (value.charCodeAt(1) & 0xfc00) === 0xdc00
    ? 2
    : 1;
```

- Correct, and a statistical tie with the chosen implementation.
- Rejected on safety, not speed: it hand-rolls UTF-16 decoding.
  Checking only the high surrogate is a tempting simplification, and
  it is wrong — an unpaired high surrogate would then swallow the
  letter after it, turning `'\uD801AB'` into `'\uD801Ab'` instead of
  `'\uD801ab'` (the unit tests pin this case). Destructuring hands the
  decoding to the engine at no measured cost.

### 4. Regex replace

```ts
value.replace(/^./, (c) => c.toUpperCase());
```

- Different semantics: only uppercases the first character, does
  **not** lower the rest.
- Regex compile + engine invocation is overhead we don't need in a hot
  path.
- `^.` matches a single UTF-16 code unit, not a full code point, so it
  shares alternative 1's astral bug (the `u` flag would fix that
  part).
- Rejected: slower and semantically narrower for no benefit.

### 5. Bracket / `at()` indexing

```ts
const first = value[0]; // `string | undefined` under noUncheckedIndexedAccess
```

- Forces an `undefined` guard for the empty-string case, where
  destructuring with a default stays branchless.
- Both index by code unit, so both share alternative 1's astral bug.
- `value.at(0)` has the same `undefined` issue and is historically a
  touch slower than `charAt`.

### 6. ASCII fast path via `charCodeAt`

```ts
const c = value.charCodeAt(0);
if (c >= 97 && c <= 122) {
  return String.fromCharCode(c - 32) + value.slice(1).toLowerCase();
}
```

- Fastest option for pure-ASCII input.
- **Not bomb-proof:** silently ignores every non-ASCII letter (`é`,
  `ç`, `ß`, Cyrillic, …). Fails the "safe" bar in §1 of CONTRIBUTING.
  Rejected.

### 7. Locale-aware casing

```ts
value.charAt(0).toLocaleUpperCase() +
  value.slice(1).toLocaleLowerCase();
```

- Correct for locale-sensitive mappings (e.g. Turkish dotless `ı` /
  `İ`).
- Depends on the host locale, so results become non-deterministic
  across environments — surprising for a general-purpose util.
- Better expressed as a future opt-in:
  `capitalize(value, { locale })`.

### 8. Grapheme-correct first "character" (`Intl.Segmenter`)

```ts
const first = segmenter.segment(value).containing(0);
// uppercase first.segment, lowercase the rest
```

- Uppercases the whole first grapheme cluster instead of its first
  code point.
- Measured about 10× slower than the chosen implementation, even
  sharing one `Segmenter` across calls; constructing one per call
  would be slower still.
- Buys almost nothing for casing. The code points after the first in a
  cluster are combining marks, joiners, and variation selectors, which
  are caseless, so uppercasing the cluster and uppercasing its first
  code point agree — the parity test confirms it across the whole
  corpus. The rare exception is a combining mark with its own case
  mapping: U+0345 COMBINING GREEK YPOGEGRAMMENI uppercases to `Ι`
  (U+0399), so for `α` + U+0345 this gives `ΑΙ` where the chosen
  implementation gives `Α` + U+0345 — which happens to be the
  titlecase form (see Gotchas).
- Rejected: ten times the cost for a difference confined to a handful
  of combining marks.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering of the candidates. Regenerate with `pnpm bench`
(Vitest + tinybench). The runnable candidates live in
[`capitalize.alternatives.ts`](./capitalize.alternatives.ts), and
their correctness is gated separately by
[`capitalize.alternatives.test.ts`](./capitalize.alternatives.test.ts)
— only implementations that match the chosen one across the corpus are
eligible.

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-04, modules loaded natively (no Vite module runner), over the
shared `STRING_INPUTS` corpus in
[`string.fixtures.ts`](./string.fixtures.ts). Higher `hz` (operations
per second over the corpus) is better.

| Implementation                                    | hz (ops/s) |     RME | vs. chosen                  |
| ------------------------------------------------- | ---------: | ------: | --------------------------- |
| **chosen** (destructure the first code point)     |    645,988 |  ±5.70% | —                           |
| surrogate-pair bit masks                          |    639,793 |  ±0.42% | tie (within noise)          |
| `codePointAt(0)` range check                      |    609,169 |  ±0.31% | chosen 1.06× faster         |
| `Intl.Segmenter` first grapheme (shared instance) |     60,975 | ±20.84% | chosen 10.6× faster         |
| `charAt(0)` (up to 0.6.0; **not** astral-correct) |    660,332 |  ±1.23% | 1.02× faster — disqualified |

Reading the table:

- Across repeated runs, the chosen implementation and the bit-mask
  check trade places within about 3% — a tie — while `codePointAt`
  stays about 6% behind both. The chosen row's wider RME comes from a
  single slow sample (a one-off pause of about 30 ms) that lands in
  whichever benchmark runs first in the group. `hz` averages
  per-sample throughput, so one slow sample barely moves it; Vitest's
  "fastest" label ranks by mean latency instead, which that sample
  does inflate, so on some runs the label lands on the bit-mask row.
- The fix costs about 2% against the old `charAt(0)` — the price of
  reading a code point instead of a code unit.
- `Intl.Segmenter` is an order of magnitude slower, which is why
  grapheme-level casing stays out unless a real need appears.

## Gotchas

- **Uppercase, not titlecase.** JavaScript has no titlecase API, so
  the first character gets its full uppercase mapping: `ß` → `SS`
  (titlecase `Ss`), `ǆ` → `Ǆ` (titlecase `ǅ`), precomposed `ᾳ` → `ΑΙ`
  (titlecase `ᾼ`). This matches lodash. True titlecasing would mean
  shipping Unicode's titlecase table as data.
- **First code point, not first grapheme.** A first "character" built
  from several code points (a base letter plus combining marks, an
  emoji ZWJ sequence) is cased one code point at a time. That is
  harmless because the trailing code points are caseless, with the
  U+0345 exception noted in alternative 8.
- **Lone surrogates pass through.** An unpaired surrogate is a
  one-unit "character": the string iterator yields it alone, so it is
  never paired with, and never swallows, the character after it.
