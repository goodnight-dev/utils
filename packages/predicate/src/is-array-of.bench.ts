import { test } from 'vitest';

import { isArrayOf } from './is-array-of';
import {
  isArrayOfEvery,
  isArrayOfForOf,
  isArrayOfIndexLoop,
} from './is-array-of.alternatives';
import { ARRAY_OF_INPUTS, isString } from './predicate.fixtures';

// Evidence for the claims in is-array-of.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-array-of.alternatives.test.ts.

type Check = (value: unknown, itemCheck: typeof isString) => boolean;

function run(isAccepted: Check): () => void {
  return () => {
    for (const input of ARRAY_OF_INPUTS) {
      isAccepted(input, isString);
    }
  };
}

test('isArrayOf — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('isArrayOf (chosen: findIndex)', run(isArrayOf)),
    bench('for...of', run(isArrayOfForOf)),
    bench('index loop', run(isArrayOfIndexLoop)),
  );
});

test('isArrayOf — reference only (skips holes, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('isArrayOf (chosen: findIndex)', run(isArrayOf)),
    bench('every', run(isArrayOfEvery)),
  );
});
