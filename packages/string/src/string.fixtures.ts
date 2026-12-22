// Shared input corpus for the string package's parity checks and benchmarks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`. One
// corpus per package so every function is measured on the same inputs; split it
// back into per-function corpora only if a function genuinely needs different
// shapes.

// How many times the long inputs repeat their filler phrase. Long enough that
// a benchmark over them measures throughput rather than fixed per-call cost.
const LONG_CASE_INPUT_REPEATS = 8;
const LONG_TOKENIZE_INPUT_REPEATS = 16;
// How many spaces make up the whitespace-only `tokenize` input.
const WHITESPACE_ONLY_LENGTH = 3;

// Whitespace beyond ASCII, for the tests and corpus of `tokenize`. Written out
// here rather than built from `code-points.ts`, so that `tokenize` is not
// tested against the constants it reads.

/** U+00A0 NO-BREAK SPACE. */
export const NO_BREAK_SPACE = '\u{A0}';

/** U+2003 EM SPACE. */
export const EM_SPACE = '\u{2003}';

/** U+3000 IDEOGRAPHIC SPACE. */
export const IDEOGRAPHIC_SPACE = '\u{3000}';

/**
 * The package's corpus, shaped for case conversion: words split by spaces,
 * separators, and case changes, with acronyms, digits, non-ASCII and astral
 * letters, and a long string for throughput. The parity tests and benchmarks
 * of `camelCase`, `capitalize`, `kebabCase`, and `snakeCase` run over it, and
 * so do the ones `pnpm new` generates for a function added to this package.
 */
export const STRING_INPUTS: readonly string[] = [
  '',
  'hello world',
  'foo_bar_baz',
  'baz-qux',
  '  --Mixed---Separators__here  ',
  'fooBar',
  'XMLHttpRequest',
  'getHTTPResponse',
  'PascalCaseName',
  'already camelCase',
  'SCREAMING_SNAKE_CASE',
  'dotted.path.segments',
  'version-2-final',
  'foo2Bar',
  'héllo wörld',
  'HélloWörld',
  'baz-Δqux',
  '日本語Text',
  '_user_id',
  'foo😀bar',
  // a cased letter outside the Basic Multilingual Plane (Deseret) leading the
  // string: a surrogate pair that case changes must treat as one character
  '𐐼𐐯𐑅𐐨𐑉𐐯𐐻 alphabet',
  // a longer, mixed string to exercise throughput rather than fixed overhead
  `${'lorem ipsum dolor sit amet '.repeat(LONG_CASE_INPUT_REPEATS)}consecteturAdipiscing-elit`,
];

/**
 * Whitespace- and separator-shaped inputs for `tokenize`. The `STRING_INPUTS`
 * corpus above is case-conversion-shaped and exercises few of the whitespace
 * edges (tabs, blank lines, Unicode spaces) that `tokenize` turns on, so it
 * gets its own corpus per the one-corpus-per-shape rule.
 */
export const TOKENIZE_INPUTS: readonly string[] = [
  '',
  ' '.repeat(WHITESPACE_ONLY_LENGTH),
  'hello world',
  '  leading and   trailing  ',
  'tabs\tand\nnewlines\r\nhere',
  'multiple   internal    spaces',
  'single',
  `unicode${NO_BREAK_SPACE}nbsp${EM_SPACE}spaces${IDEOGRAPHIC_SPACE}here`,
  'trailing-newline\n',
  '\n\nleading blank lines',
  'punctuation, stays. attached!',
  // a longer string to exercise throughput rather than fixed overhead
  `${'lorem ipsum dolor sit amet '.repeat(LONG_TOKENIZE_INPUT_REPEATS)}consectetur`,
];
