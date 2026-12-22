import { test } from 'vitest';

import { isRecordOf } from './is-record-of';
import {
  isRecordOfForIn,
  isRecordOfKeys,
  isRecordOfLooseObject,
  isRecordOfValuesForOf,
} from './is-record-of.alternatives';
import { isString, RECORD_OF_INPUTS } from './predicate.fixtures';

// Evidence for the claims in is-record-of.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-record-of.alternatives.test.ts.

type Check = (value: unknown, valueCheck: typeof isString) => boolean;

function run(isAccepted: Check): () => void {
  return () => {
    for (const input of RECORD_OF_INPUTS) {
      isAccepted(input, isString);
    }
  };
}

test('isRecordOf — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('isRecordOf (chosen: Object.values and every)', run(isRecordOf)),
    bench('Object.values and for...of', run(isRecordOfValuesForOf)),
    bench('Object.keys', run(isRecordOfKeys)),
    bench('for...in with Object.hasOwn', run(isRecordOfForIn)),
  );
});

test('isRecordOf — reference only (accepts objects that are not plain, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('isRecordOf (chosen: Object.values and every)', run(isRecordOf)),
    bench('looser object test', run(isRecordOfLooseObject)),
  );
});
