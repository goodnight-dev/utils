import { bench, describe } from 'vitest';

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

describe('tokenize — correct candidates', () => {
  bench('tokenize (chosen: hand-rolled scan, no regex)', () => {
    run(tokenize);
  });

  bench('split(/\\s+/) + filter', () => {
    run(tokenizeSplitFilter);
  });

  bench('trim + split(/\\s+/)', () => {
    run(tokenizeTrimSplit);
  });
});

describe('tokenize — reference only (fails parity, never shipped)', () => {
  bench('split(space) + filter (not whitespace-correct)', () => {
    run(tokenizeNaiveSpace);
  });
});
