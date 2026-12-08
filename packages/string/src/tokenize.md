# `tokenize`

> Split a string into an array of non-empty tokens. By default, split
> on runs of Unicode whitespace, dropping the empty tokens that
> leading, trailing, and repeated whitespace would otherwise produce —
> so an empty or whitespace-only string yields `[]`. An optional
> `separator` splits on a literal string instead (matched literally,
> never compiled as a pattern); `''` splits into code points. Only
> non-empty tokens are returned. Repo-only notes — never published to
> npm.

## Chosen implementation

```ts
export interface TokenizeOptions {
  separator?: string;
}

export function tokenize(
  value: string,
  options?: TokenizeOptions,
): string[] {
  const separator = options?.separator;

  if (separator === undefined) {
    return tokenizeWhitespace(value);
  }

  if (separator === '') {
    // Spreading iterates by code point, so a surrogate pair stays intact.
    return [...value];
  }

  return value.split(separator).filter((token) => token !== '');
}

function tokenizeWhitespace(value: string): string[] {
  const tokens: string[] = [];
  const length = value.length;
  let start = -1; // index where the current token began; -1 means "in whitespace"

  for (let index = 0; index < length; index++) {
    const code = value.charCodeAt(index);
    const isWhitespace =
      code === 32 ||
      (code >= 9 && code <= 13) ||
      (code >= 0xa0 &&
        (code === 0xa0 ||
          code === 0x1680 ||
          (code >= 0x2000 && code <= 0x200a) ||
          code === 0x2028 ||
          code === 0x2029 ||
          code === 0x202f ||
          code === 0x205f ||
          code === 0x3000 ||
          code === 0xfeff));

    if (isWhitespace) {
      if (start !== -1) {
        tokens.push(value.slice(start, index));
        start = -1;
      }
    } else if (start === -1) {
      start = index;
    }
  }

  if (start !== -1) {
    tokens.push(value.slice(start, length));
  }

  return tokens;
}
```

Why this one:

- **Zero regex, by evidence and not by dogma.** `value.split(/\s+/)`
  is a perfectly correct, ReDoS-safe candidate — a single character
  class with one quantifier is linear and has nothing to backtrack
  into — but the hand-rolled scan is at least as fast as every correct
  rival (see the benchmark) _and_ removes the regex surface entirely.
  When the safest option is also (tied for) the fastest, there is no
  trade to make. The regex was measured, not assumed guilty.
- **No caller-supplied-regex surface at all.** The non-default path is
  `value.split(separator)` on a _literal_ string; the function never
  compiles or runs a pattern a caller hands it. The "every other npm
  CVE is an unbounded regex" failure mode — a caller-controlled
  pattern going super-linear — simply cannot occur here. A caller who
  wants regex splitting uses `String.prototype.split` directly and
  owns that pattern's safety.
- **Single pass, single array.** The scan emits the token list in one
  left-to-right pass with one `push` per token. There is no
  intermediate array of boundary empty strings to `filter` away (as in
  `split(/\s+/)` + filter) and no separate `trim` pass (as in
  `trim()` + split).
- **ASCII-first whitespace test.** Space, tab, and the four line
  terminators are the overwhelming majority of real whitespace, so
  they are tested with plain numeric comparisons first; the rarer
  Unicode space separators sit behind a single `code >= 0xa0` guard,
  so letters and digits — the bulk of real input — fall through after
  two or three comparisons.
- **The whitespace set is exactly ECMAScript `\s`.** Enumerated to
  match `WhiteSpace` + `LineTerminator`: tab/LF/VT/FF/CR (`9`–`13`),
  space (`32`), NBSP (`00a0`), the `Zs` separators (`1680`,
  `2000`–`200a`, `202f`, `205f`, `3000`), the line/paragraph
  separators (`2028`/`2029`), and ZWNBSP/BOM (`feff`). The parity test
  gates this against a real `\s` split across the corpus, so the two
  definitions cannot silently drift.
- **Surrogate-safe without code-point bookkeeping.** Every whitespace
  character is in the BMP, so a per-code-unit scan can never
  misclassify one half of a surrogate pair as whitespace. Tokens are
  produced by `slice`, which keeps any astral code point inside a
  token intact. Unlike `camelCase`, no `codePointAt` / width-stepping
  is needed — the Unicode correctness falls out of _where_ the
  boundaries are, not _how_ the characters are read.
- **Dropping empty tokens is the point of `tokenize`.** It is what
  distinguishes this from `String.prototype.split`: whitespace runs,
  leading/trailing whitespace, and repeated separators all behave the
  way word/segment extraction wants (`'/usr/local/bin'` on `'/'` is
  three segments, not five with two empties). Callers who need empty
  fields preserved (CSV-style) have native `split`, which is the
  honest dividing line.

## Alternatives considered

### 1. `split(/\s+/)` + filter

```ts
value.split(/\s+/u).filter((token) => token !== '');
```

- Correct and compact, and the regex is ReDoS-safe (one class, one
  quantifier → linear). Perfectly fine for a non-hot path.
- Allocates an intermediate array that includes the leading/trailing
  empty strings, then a second array to filter them out — two passes,
  two allocations.
- Measured ~8% slower than the chosen scan (outside the noise band),
  and it keeps a regex where the scan needs none. Rejected as the
  default on both counts.

### 2. `trim()` + `split(/\s+/)`

```ts
const trimmed = value.trim();
return trimmed === '' ? [] : trimmed.split(/\s+/u);
```

- Also correct. Trimming first removes the boundary empties, so it
  trades the `filter` pass for a `trim` pass plus an empty-input
  guard.
- The common idiom, and on the benchmark it is a statistical **tie**
  with the chosen scan (within the combined noise band) — so it loses
  only on the tiebreaker that matters for this library: it still runs
  a regex. Rejected narrowly; it would be an entirely reasonable
  implementation if the scan's whitespace enumeration were ever judged
  too much code to maintain.

### 3. Single-space split

```ts
value.split(' ').filter((token) => token !== '');
```

- The naive reach, and regex-free, so it looks like it fits the house
  style.
- **Incorrect:** it only splits on `U+0020`, so tabs, newlines, and
  every Unicode space separator are swallowed into tokens. The parity
  test asserts it diverges (`tokenize('a\tb')` is `['a', 'b']`; this
  yields `['a\tb']`).
- Its speed edge is slight: on the corpus it benchmarks about 6%
  faster than the chosen scan — a sliver next to the 3× that
  `camelCase`'s ASCII-bitwise variant buys with its incorrectness —
  and wrong at any speed (CONTRIBUTING §1). Kept only as the
  correctness floor, the same role the ASCII-bitwise variant plays for
  `camelCase`.

### 4. The scan split under the complexity cap

```ts
function isNonAsciiWhitespace(code: number): boolean {
  return code === 0xa0 || code === 0x1680 || /* … */ code === 0xfeff;
}

// …and in the loop:
const isWhitespace =
  code === 32 ||
  (code >= 9 && code <= 13) ||
  (code >= 0xa0 && isNonAsciiWhitespace(code));
```

- ESLint caps cyclomatic complexity at 10, and the chosen scan is at
  19: its whitespace test alone holds thirteen `||` and `&&`
  operators. Three splits that pass the cap are checked in and gated
  by the parity test: the test for whitespace above `U+00A0` in a
  helper (above), the same test as a lookup in a `Set` of code points,
  and the whole whitespace test in an `isWhitespaceCode` helper.
- All three are slower than the one-function scan: the `Set` lookup by
  1–2%, the helper by 3–5%, and the whole test in a helper by 17–24%
  (see
  [Split under the complexity cap](#split-under-the-complexity-cap)).
  The helper costs that much although only 3 of the corpus's 632
  characters reach it.
- Rejected on speed: the scan stays one function, and its `complexity`
  override cites [`tokenize.bench.ts`](./tokenize.bench.ts)
  (CONTRIBUTING §1).

### 5. The forms eslint-plugin-unicorn prefers

```ts
const code = value.codePointAt(index); // in place of value.charCodeAt(index)
```

- `unicorn/prefer-code-point` asks for `codePointAt` over
  `charCodeAt`. In this scan the two decide the same: no whitespace
  code point lies outside the Basic Multilingual Plane, so a whole
  code point read at a surrogate pair tests the same as its first code
  unit. The parity test gates the variant.
- It is slower, by 3.7–11.5% in three runs (see
  [The forms eslint-plugin-unicorn prefers](#the-forms-eslint-plugin-unicorn-prefers)),
  so the scan keeps `charCodeAt` with an override that cites
  [`tokenize.bench.ts`](./tokenize.bench.ts) (CONTRIBUTING §1).
- The split by code point for `separator: ''` does take unicorn's
  spread over `Array.from`: measured side by side, the spread was as
  fast or faster.

### Rejected API option: a RegExp separator

Allowing `separator` to be a `RegExp` (so callers could pass, say,
`/[,;]/`) would be more powerful, but it reintroduces exactly the
caller-controlled-regex (ReDoS) surface the string-only design removes
— `tokenize` would be compiling and running patterns it did not write.
`String.prototype.split` already accepts a `RegExp` for callers who
want that and accept responsibility for the pattern, so the capability
is not lost, only moved to where the safety trade-off is explicit. If
a future need is real, a separate, clearly-named entry point (not a
widening of this option's type) would be the way in.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering of the candidates. Regenerate with `pnpm bench`
(Vitest + tinybench). The runnable candidates live in
[`tokenize.alternatives.ts`](./tokenize.alternatives.ts), and their
correctness is gated separately by
[`tokenize.alternatives.test.ts`](./tokenize.alternatives.test.ts) —
only implementations that match the chosen one across the corpus are
eligible.

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-05, modules loaded natively (no Vite module runner), over the
`TOKENIZE_INPUTS` corpus in
[`string.fixtures.ts`](./string.fixtures.ts). Higher `hz` (operations
per second over the corpus) is better.

| Implementation                                  | hz (ops/s) |    RME | vs. chosen                  |
| ----------------------------------------------- | ---------: | -----: | --------------------------- |
| **chosen** (hand-rolled scan, no regex)         |    381,632 | ±0.24% | —                           |
| `trim()` + `split(/\s+/)`                       |    378,240 | ±0.29% | tie (within noise)          |
| `split(/\s+/)` + filter                         |    352,853 | ±0.27% | chosen 1.08× faster         |
| single-space split (**not** whitespace-correct) |    404,182 | ±0.27% | 1.06× faster — disqualified |

Reading the table:

- The chosen scan is ~8% faster than `split(/\s+/)` + filter — a real
  gap given the tight relative-margin-of-error on both — and a
  statistical tie with the `trim` + split idiom. So among correct
  implementations it is never slower, and it is the only one with no
  regex at all; that combination is why it wins.
- The single-space split is in the table only to make the correctness
  floor concrete: it is **not** Unicode-whitespace-correct (it fails
  parity on the tab/newline/Unicode-space inputs). It is about 6%
  faster on this corpus — a sliver next to the real 3× that
  `camelCase`'s ASCII-bitwise variant buys with its incorrectness —
  and disqualified all the same.

### Split under the complexity cap

The scan split so that no function passes ESLint's complexity cap of
10 (alternative §4), in a block of its own in
[`tokenize.bench.ts`](./tokenize.bench.ts). Environment: Node 26.13.1,
Apple M1 Max, macOS 26.6.2 (arm64), 2026-12-08, modules loaded
natively, over the `TOKENIZE_INPUTS` corpus.

| Implementation                        | hz (ops/s) |    RME | vs. chosen         |
| ------------------------------------- | ---------: | -----: | ------------------ |
| **chosen** (the scan in one function) |    382,087 | ±0.23% | —                  |
| non-ASCII test as a `Set` lookup      |    375,331 | ±0.25% | chosen 1.8% faster |
| non-ASCII test in a helper            |    367,172 | ±0.25% | chosen 4.1% faster |
| whole whitespace test in a helper     |    325,738 | ±0.23% | chosen 17% faster  |

Reading the table:

- Every split is slower, and the order held in each of three clean
  runs: the chosen scan led the `Set` lookup by 1.3–1.8%, the helper
  by 3.4–5.3%, and the whole test in a helper by 17–24%. A further
  run, disturbed by other load on the machine (the chosen row's RME
  reached ±9.8%), was discarded.
- The chosen row also pays for `tokenize`'s option check, which the
  alternatives skip, so the gaps understate what a split would cost
  the shipped function.

### The forms eslint-plugin-unicorn prefers

The scan reading each character with `codePointAt`. In a block of its
own in [`tokenize.bench.ts`](./tokenize.bench.ts) (alternative §5).
Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-08, modules loaded natively, over the `TOKENIZE_INPUTS`
corpus.

| Implementation            | hz (ops/s) |    RME | vs. chosen         |
| ------------------------- | ---------: | -----: | ------------------ |
| **chosen** (`charCodeAt`) |    383,527 | ±0.22% | —                  |
| `codePointAt`             |    369,117 | ±0.23% | chosen 3.9% faster |

Reading the table:

- In three runs the chosen scan led by 3.7–11.5%; the table is the
  third run.
- As with the splits above, the chosen row also pays for `tokenize`'s
  option check, which the alternative skips, so the gap understates
  what the change would cost the shipped function.

## Gotchas

- **Only non-empty tokens are returned.** This is deliberate, and the
  one real behavioral difference from `String.prototype.split`. If you
  need empty fields preserved (parsing `a,,b` as three fields
  including the empty middle), use native `split`; `tokenize` is for
  extracting meaningful tokens, not for round-tripping delimited data.
- **`separator: ''` splits by code point, not UTF-16 code unit.** It
  spreads the string (`[...value]`), so
  `tokenize('a😀b', { separator: '' })` is `['a', '😀', 'b']` — native
  `'a😀b'.split('')` would split the emoji into two lone surrogates.
  It is code-point granularity, though: a grapheme cluster (a ZWJ
  emoji, or a base letter plus a combining mark) still decomposes into
  its code points. Reach for `Intl.Segmenter` if you need
  grapheme-aware splitting.
- **`separator` is matched literally.** Regex metacharacters are not
  special: `tokenize('a.b.c', { separator: '.' })` splits on the dot,
  not on "any character." This is both the safety property (no pattern
  compilation) and an ergonomic one (no escaping needed).
- **The whitespace set mirrors `\s` exactly, and is verified to.** The
  parity test compares the scan against a real `/\s+/` split across
  the corpus. If a future ECMAScript edition ever changed what `\s`
  matches (it effectively never has), that test would catch the
  divergence — but the enumerated set in the scan would then need a
  matching update.
- **Whitespace detection is per code unit**, which is sound only
  because every whitespace code point is in the BMP (there is no
  astral whitespace). Tokens themselves may contain astral code
  points; they are carried through by `slice` untouched.
- **No locale awareness, no grapheme or word segmentation.** Tokens
  are the substrings between whitespace (or separator) boundaries,
  nothing more. A segmentation-aware tokenizer over `Intl.Segmenter`
  would be a separate, explicitly-named function if a real need
  appears — not a silent change to this one.
