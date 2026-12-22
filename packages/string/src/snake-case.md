# `snakeCase`

> Convert a string to `snake_case`: lowercase every word and join the
> words with single underscores. A word boundary is any of three
> things — a run of non-alphanumeric characters (dropped), a
> lower/digit/caseless character followed by an uppercase letter
> (`fooBar` → `foo_bar`), or the tail of an acronym (`XMLHttp` →
> `xml_http`). Word detection and casing are both Unicode-correct, not
> ASCII-only. This is the inverse of [`camelCase`](./camel-case.md)
> plus camelHump splitting — which is the usual reason to reach for
> `snakeCase` at all.

## Chosen implementation

`snakeCase` is a one-line wrapper over the shared word-splitting
engine `toDelimitedCase`, which it calls with an underscore;
[`kebabCase`](./kebab-case.md) calls the same engine with a hyphen.
The engine was extracted to [`delimited-case.ts`](./delimited-case.ts)
so the one algorithm is written once, not twice; the extraction is
behavior-preserving and performance-neutral — the benchmark below is
unchanged within noise. Later, its character classification and
word-boundary test moved into small helpers, to keep each function
under ESLint's complexity cap of 10; measured side by side with the
previous form on 2026-12-08, the engine came out 1–2% faster, so the
table below still holds. On 2026-12-21 its word-start test came to
take its five values in one options object, the form `max-params` asks
for, and the two forms measured a tie (alternative §4), so the tables
still hold.

```ts
export function snakeCase(value: string): string {
  return toDelimitedCase(value, '_');
}
```

The engine itself:

```ts
const UNICODE_ALPHANUMERIC_REGEX = /\p{L}|\p{N}/u;

export function toDelimitedCase(
  value: string,
  separator: string,
): string {
  const length = value.length;
  const output: string[] = [];

  let isSeparatorPending = false;
  let wasPreviousUpper = false;
  let hasStarted = false;
  let index = 0;

  while (index < length) {
    const code = value.charCodeAt(index);

    let character: string;
    let isUpper: boolean;
    let step: number;

    if (code < 128) {
      isUpper = isAsciiUppercase(code);
      if (!isUpper && !isAsciiLowercaseOrDigit(code)) {
        isSeparatorPending = hasStarted;
        index++;
        continue;
      }
      character = isUpper
        ? String.fromCodePoint(code + 32)
        : value.charAt(index);
      step = 1;
    } else {
      const codePoint = value.codePointAt(index)!; // index < length
      const raw = String.fromCodePoint(codePoint);
      step = raw.length;
      if (!UNICODE_ALPHANUMERIC_REGEX.test(raw)) {
        isSeparatorPending = hasStarted;
        index += step;
        continue;
      }
      character = raw.toLowerCase();
      isUpper = character !== raw;
    }

    if (
      isSeparatorPending ||
      isWordStart({
        hasStarted,
        isUpper,
        next: index + step,
        value,
        wasPreviousUpper,
      })
    ) {
      output.push(separator);
    }

    isSeparatorPending = false;
    output.push(character);
    hasStarted = true;
    wasPreviousUpper = isUpper;
    index += step;
  }

  return output.join('');
}

function isAsciiLowercaseOrDigit(code: number): boolean {
  return (code >= 97 && code <= 122) || (code >= 48 && code <= 57);
}

function isAsciiUppercase(code: number): boolean {
  return code >= 65 && code <= 90;
}

function isLowercaseAt(value: string, index: number): boolean {
  if (index >= value.length) return false;
  const code = value.charCodeAt(index);
  if (code < 128) return code >= 97 && code <= 122;
  const codePoint = value.codePointAt(index)!; // index < length
  const character = String.fromCodePoint(codePoint);
  return character.toUpperCase() !== character;
}

interface WordStartOptions {
  readonly hasStarted: boolean;
  readonly isUpper: boolean;
  readonly next: number;
  readonly value: string;
  readonly wasPreviousUpper: boolean;
}

function isWordStart(options: WordStartOptions): boolean {
  return (
    options.hasStarted &&
    options.isUpper &&
    (!options.wasPreviousUpper ||
      isLowercaseAt(options.value, options.next))
  );
}
```

Why this one:

- **One pass, ASCII fast path, regex on the cold path only.** Like
  [`camelCase`](./camel-case.md), the common case (ASCII letters and
  digits) is classified with pure numeric comparisons; the Unicode
  alphanumeric regex runs only for code points `>= 128`. Casing comes
  for free in both paths — ASCII uppercase is lowercased with
  `code + 32`, non-ASCII with one `toLowerCase()` whose result also
  tells us the character _was_ uppercase (`lower !== raw`).
- **Boundaries are decided from one bit of history and, rarely, one of
  lookahead.** `wasPreviousUpper` plus the current character covers
  the two common boundaries — delimiter runs (via
  `isSeparatorPending`) and `lower|Upper` transitions. The third — the
  tail of an acronym, the `R` in `HTTPResponse` — is the only case
  needing lookahead, and `&&` short-circuiting means `isLowercaseAt`
  is consulted _only_ when an uppercase letter directly follows
  another uppercase letter. For ordinary text it never runs.
- **`push`, not a pre-sized array.** This is the deliberate departure
  from `camelCase`. There, the output is never longer than the input,
  so `new Array(value.length)` with indexed writes is a safe, free
  win. Here a camelHump inserts a `_` _without consuming an input
  character_ (`'aB'.length === 2` but `snakeCase('aB') === 'a_b'`,
  three characters), so that bound no longer holds. Rather than
  pre-size to a looser `2 * length` and carry the trimming
  bookkeeping, the engine uses `push`. The benchmark (below) confirms
  this is the right call: the readable regex is the only correct rival
  and it is far slower, so there is no pre-sizing win being left on
  the table.
- **Unicode-correct case detection.** "Uppercase" is "has a distinct
  lowercase form" (`character !== raw`), so accented Latin, Greek, and
  Cyrillic split at their humps (`HélloWörld` → `héllo_wörld`);
  caseless scripts (CJK) and digits are treated as non-uppercase, so
  they never start an acronym tail but a following capital still opens
  a new word (`日本語Text` → `日本語_text`).

## Alternatives considered

### 1. Two-pass regex, then split/join

```ts
value
  .replace(/([\p{Ll}\p{Lo}\p{N}])(\p{Lu})/gu, '$1_$2') // word|Word
  .replace(/(\p{Lu}+)(\p{Lu}\p{Ll})/gu, '$1_$2') // acroNymTail
  .split(/[^\p{L}\p{N}]+/u)
  .filter(Boolean)
  .map((word) => word.toLowerCase())
  .join('_');
```

- The readable approach, and genuinely correct — it is the parity
  oracle's rival in
  [`snake-case.alternatives.test.ts`](./snake-case.alternatives.test.ts)
  and matches the chosen implementation across the whole corpus,
  acronyms and Unicode included.
- But it runs the regex engine over the entire string several times
  per call and allocates intermediate arrays. Measured ~1.4× slower
  than the single-pass loop (see Benchmarks). Rejected as the default
  for that reason — the chosen loop is the fastest _correct_ option,
  which is the bar (CONTRIBUTING §1).

### 2. ASCII-only with bitwise case conversion (no Unicode handling)

```ts
output += isUpper
  ? String.fromCharCode(code + 32)
  : value.charAt(index);
```

- Fastest variant measured, by a wide margin (~2.4×).
- **Not bomb-proof:** every non-ASCII byte is treated as a delimiter,
  so accented letters, CJK, and non-ASCII digits are dropped, and
  astral-plane input risks surrogate-pair corruption —
  `snakeCase('héllo wörld')` would lose the `é`/`ö`.
- Rejected: same reasoning as `camelCase` §4. The parity test asserts
  this variant diverges so it can never be mistaken for shippable.

### 3. The forms eslint-plugin-unicorn prefers

```ts
const code = value.codePointAt(index); // the loop, in place of charCodeAt
// and in the acronym-tail lookahead: value.codePointAt(index)
```

- `unicorn/prefer-code-point` asks for `codePointAt` over `charCodeAt`
  at two places in the shared engine: its loop and its acronym-tail
  lookahead. A variant for each is checked in and gated by the parity
  test. The loop variant reuses the code point on the non-ASCII path,
  where the chosen engine reads it a second time.
- Both are slower: the loop by 4.4–5.1% and the lookahead by 3.3–3.7%
  in three runs. The lookahead runs only when an uppercase letter
  follows another, which the corpus's acronyms and
  `SCREAMING_SNAKE_CASE` make common.
- Rejected on speed: the engine keeps `charCodeAt` in both places,
  each with an override that cites
  [`snake-case.bench.ts`](./snake-case.bench.ts) (CONTRIBUTING §1).
  The rule's third finding in the engine, `String.fromCodePoint` for a
  lowercased ASCII capital, tied with `fromCharCode` and ships. See
  [The forms eslint-plugin-unicorn prefers](#the-forms-eslint-plugin-unicorn-prefers).

### 4. The word-start test with five parameters

```ts
function isWordStartFromParameters(
  value: string,
  next: number,
  hasStarted: boolean,
  isUpper: boolean,
  wasPreviousUpper: boolean,
): boolean;
```

- The form the engine shipped with until `max-params` capped a
  function at three parameters. A function that needs more takes an
  options object, which counts as one, so the shipped engine passes
  its word-start test the five values in one object.
- The object costs nothing measurable in this loop: in two sets of ten
  runs, alternating the order, the five-parameter form led by 0.1% and
  0.5% at the median, less than the spread within either set.
- Rejected: a tie, so the engine takes the form the rule asks for, as
  it took `String.fromCodePoint` in §3. See
  [Three parameters at most](#three-parameters-at-most).

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering of the candidates. Regenerate with `pnpm bench`.
The runnable candidates live in
[`snake-case.alternatives.ts`](./snake-case.alternatives.ts), and
their correctness is gated separately by
[`snake-case.alternatives.test.ts`](./snake-case.alternatives.test.ts)
— only implementations that match the chosen one across the corpus are
eligible.

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-08, modules loaded natively (no Vite module runner), over the
`STRING_INPUTS` corpus in
[`string.fixtures.ts`](./string.fixtures.ts). Higher `hz` (operations
per second over the corpus) is better.

| Implementation                    | hz (ops/s) |    RME | vs. chosen                  |
| --------------------------------- | ---------: | -----: | --------------------------- |
| **chosen** (inline, push)         |    109,447 | ±0.27% | —                           |
| two-pass regex (split and join)   |     77,241 | ±0.30% | chosen 1.42× faster         |
| ASCII only (**not** Unicode-safe) |    263,270 | ±0.28% | 2.41× faster — disqualified |

Reading the table:

- The single-pass loop is ~1.4× the throughput of the readable regex,
  the only correct rival — the ASCII fast path and the avoided
  intermediate allocations are what earn it.
- The ASCII-only variant is ~2.4× faster than the chosen
  implementation and is **still rejected** — it drops every non-ASCII
  letter, so it fails parity. It is in the table only to make the
  trade-off concrete.

### The forms eslint-plugin-unicorn prefers

The shared engine reading characters with `codePointAt` in its
lookahead, and in its loop. In a block of its own in
[`snake-case.bench.ts`](./snake-case.bench.ts) (alternative §3).
Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-08, modules loaded natively, over the `STRING_INPUTS` corpus.

| Implementation                 | hz (ops/s) |    RME | vs. chosen         |
| ------------------------------ | ---------: | -----: | ------------------ |
| **chosen** (`charCodeAt`)      |    108,828 | ±0.28% | —                  |
| `codePointAt` in the lookahead |    105,305 | ±0.27% | chosen 3.3% faster |
| `codePointAt` in the loop      |    104,263 | ±0.28% | chosen 4.4% faster |

Reading the table:

- In three runs the chosen engine led the lookahead variant by
  3.3–3.7% and the loop variant by 4.4–5.1%; the table is the third
  run.

### Three parameters at most

The shipped engine, whose word-start test takes one options object,
against the same engine passing the five values as parameters of their
own. In a block of its own in
[`snake-case.bench.ts`](./snake-case.bench.ts) (alternative §4).
Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively, over the `STRING_INPUTS` corpus.

| Implementation                  | hz (ops/s) |    RME | vs. chosen       |
| ------------------------------- | ---------: | -----: | ---------------- |
| **chosen** (one options object) |    108,331 | ±0.25% | —                |
| five parameters                 |    108,945 | ±0.23% | 0.6% faster, tie |

Reading the table:

- Two sets of ten runs, each alternating the order of the two forms:
  the five-parameter form led by 0.1% at the median in the first set
  and by 0.5% in the second. Within the second set, the options object
  alone ranged over 1.1% from run to run. The table is the run in the
  file's order nearest the second set's median.
- A gap that small is a tie here, so the rule's form ships, with no
  override.

## Gotchas

- **camelHumps are boundaries, acronyms are split at their tail.**
  `snakeCase('XMLHttpRequest')` is `'xml_http_request'`: a run of
  capitals stays together until the last one, which begins the next
  word because it is followed by a lowercase letter. A trailing
  all-caps run with no following lowercase is left whole
  (`snakeCase('ABC') === 'abc'`).
- **Digits attach to the preceding word, but a digit→uppercase
  transition is a boundary.** `snakeCase('foo2Bar')` is `'foo2_bar'`.
  This keeps round-trips with `camelCase` sane (`camelCase` likewise
  keeps digits inside a word).
- Consecutive delimiters of any kind (`"user__id"`, `"foo...bar"`,
  `"foo_-!bar"`) collapse to a single underscore, and leading/trailing
  delimiters are dropped rather than turned into stray underscores —
  `isSeparatorPending` is only ever flushed in front of a real
  character.
- `codePointAt` is typed to return `number | undefined`, but the loop
  and the look-ahead each read it only below `length`, where it always
  returns a number, so the result is asserted with `!` and the lint
  directive gives the reason, as in `camelCase`. A guard that narrowed
  it instead was a branch no input could take.
- Locale-sensitive casing (Turkish dotless `ı`/`İ`) is **not** handled
  — this uses `toLowerCase`/`toUpperCase`, not the locale variants,
  for determinism.
- Grapheme clusters spanning multiple code points (emoji ZWJ
  sequences, combining marks) are processed per code point, not per
  grapheme — an `Intl.Segmenter` variant would be the fix if it ever
  matters in practice.
