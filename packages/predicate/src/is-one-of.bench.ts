import { test } from 'vitest';

import { isOneOf } from './is-one-of';
import {
  isOneOfIndexOf,
  isOneOfLoop,
  isOneOfObjectIs,
  isOneOfSet,
} from './is-one-of.alternatives';
import {
  LONG_ONE_OF_ALLOWED,
  ONE_OF_ALLOWED,
  ONE_OF_INPUTS,
} from './predicate.fixtures';

// Evidence for the claims in is-one-of.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-one-of.alternatives.test.ts.

type Check = (value: unknown, allowedValues: readonly unknown[]) => boolean;

function run(isAccepted: Check, allowed: readonly unknown[]): () => void {
  return () => {
    for (const input of ONE_OF_INPUTS) {
      isAccepted(input, allowed);
    }
  };
}

test('isOneOf — correct candidates, over a short list', async ({ bench }) => {
  await bench.compare(
    bench('isOneOf (chosen: includes)', run(isOneOf, ONE_OF_ALLOWED)),
    bench('loop', run(isOneOfLoop, ONE_OF_ALLOWED)),
    bench('Set per call', run(isOneOfSet, ONE_OF_ALLOWED)),
  );
});

test('isOneOf — correct candidates, over a long list', async ({ bench }) => {
  await bench.compare(
    bench('isOneOf (chosen: includes)', run(isOneOf, LONG_ONE_OF_ALLOWED)),
    bench('loop', run(isOneOfLoop, LONG_ONE_OF_ALLOWED)),
    bench('Set per call', run(isOneOfSet, LONG_ONE_OF_ALLOWED)),
  );
});

test('isOneOf — reference only (wrong on NaN or -0, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('isOneOf (chosen: includes)', run(isOneOf, ONE_OF_ALLOWED)),
    bench('indexOf', run(isOneOfIndexOf, ONE_OF_ALLOWED)),
    bench('some with Object.is', run(isOneOfObjectIs, ONE_OF_ALLOWED)),
  );
});
