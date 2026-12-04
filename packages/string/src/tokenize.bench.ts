import { test } from 'vitest';

import {
  tokenizeNaiveSpace,
  tokenizeSplitFilter,
  tokenizeTrimSplit,
} from './tokenize.alternatives';
import { tokenize } from './tokenize';
import { TOKENIZE_INPUTS } from './string.fixtures';

// Evidence for the claims in tokenize.md. Run with `pnpm bench`. These numbers
// are not a CI gate — microbenchmarks are too noisy to fail a build on — they
// are reproducible evidence, snapshotted into the notes with an environment
// stamp. Correctness is enforced separately by tokenize.alternatives.test.ts.

function run(fn: (value: string) => string[]): void {
  for (const input of TOKENIZE_INPUTS) {
    fn(input);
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
