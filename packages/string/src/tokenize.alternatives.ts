// Rejected tokenize implementations, kept runnable so the benchmark can
// substantiate the claims in `tokenize.md` and the parity test can prove which
// ones are actually correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation lives in `tokenize.ts` and is the
// single source of truth; these exist only for comparison. Each reproduces the
// default (whitespace) tokenization — the part the chosen implementation
// optimizes — so they are compared against `tokenize(value)` with no separator.

const WHITESPACE_RUN = /\s+/u;

/**
 * Split on the space character alone. Tempting for space-separated input and the
 * fastest of these, but **incorrect**: it ignores tabs, line breaks, and Unicode
 * spaces, so it fails parity. Kept only to show that speed does not override
 * correctness; the parity test asserts it diverges.
 */
export function tokenizeNaiveSpace(value: string): string[] {
  return value.split(' ').filter((token) => token !== '');
}

/**
 * Split on a run of whitespace, then drop the empty tokens that leading and
 * trailing whitespace produce. Correct and compact; the regex is ReDoS-safe (one
 * character class, one quantifier — linear, no backtracking). Rejected only on
 * speed: see the benchmark.
 */
export function tokenizeSplitFilter(value: string): string[] {
  return value.split(WHITESPACE_RUN).filter((token) => token !== '');
}

/**
 * Trim first so there are no leading/trailing boundary empties, then split —
 * trading the `filter` pass for a `trim` and an empty-input guard. Produces the
 * same output as the chosen implementation.
 */
export function tokenizeTrimSplit(value: string): string[] {
  const trimmed = value.trim();
  return trimmed === '' ? [] : trimmed.split(WHITESPACE_RUN);
}
