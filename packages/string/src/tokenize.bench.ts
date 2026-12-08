import { test } from 'vitest';

import { TOKENIZE_INPUTS } from './string.fixtures';
import { tokenize } from './tokenize';
import {
  tokenizeCodePointAt,
  tokenizeNaiveSpace,
  tokenizeNonAsciiHelper,
  tokenizeNonAsciiSet,
  tokenizeSplitFilter,
  tokenizeTrimSplit,
  tokenizeWhitespaceHelper,
} from './tokenize.alternatives';

// Evidence for the claims in tokenize.md. Run with `pnpm bench`. These numbers
// are not a CI gate — microbenchmarks are too noisy to fail a build on — they
// are reproducible evidence, snapshotted into the notes with an environment
// stamp. Correctness is enforced separately by tokenize.alternatives.test.ts.

function run(candidate: (value: string) => string[]): void {
  for (const input of TOKENIZE_INPUTS) {
    candidate(input);
  }
}

test('tokenize — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('tokenize (chosen: hand-rolled scan, no regex)', () => {
      run(tokenize);
    }),
    bench('split(/\\s+/) + filter', () => {
      run(tokenizeSplitFilter);
    }),
    bench('trim + split(/\\s+/)', () => {
      run(tokenizeTrimSplit);
    }),
  );
});

test('tokenize — reference only (fails parity, never shipped)', async ({
  bench,
}) => {
  await bench('split(space) + filter (not whitespace-correct)', () => {
    run(tokenizeNaiveSpace);
  }).run();
});

// The scan split so that no function passes ESLint's complexity cap of 10,
// against the one-function scan that ships with a `complexity` override. See
// "Split under the complexity cap" in tokenize.md.
test('tokenize — split under the complexity cap', async ({ bench }) => {
  await bench.compare(
    bench('tokenize (chosen: the scan in one function)', () => {
      run(tokenize);
    }),
    bench('non-ASCII test as a Set lookup', () => {
      run(tokenizeNonAsciiSet);
    }),
    bench('non-ASCII test in a helper', () => {
      run(tokenizeNonAsciiHelper);
    }),
    bench('whole whitespace test in a helper', () => {
      run(tokenizeWhitespaceHelper);
    }),
  );
});

// The scan in the form eslint-plugin-unicorn asks for, against the shipped
// scan, which keeps `charCodeAt` with an override. See "The forms
// eslint-plugin-unicorn prefers" in tokenize.md.
test('tokenize — the forms eslint-plugin-unicorn prefers', async ({
  bench,
}) => {
  await bench.compare(
    bench('tokenize (chosen: charCodeAt)', () => {
      run(tokenize);
    }),
    bench('codePointAt', () => {
      run(tokenizeCodePointAt);
    }),
  );
});
