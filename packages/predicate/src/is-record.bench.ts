import { test } from 'vitest';

import { isRecord } from './is-record';
import { isRecordWalkPrototype } from './is-record.alternatives';
import { RECORD_INPUTS } from './predicate.fixtures';

// Evidence for the claim in is-record.md. Run with `pnpm bench`. Not a CI gate —
// microbenchmarks are too noisy — just reproducible evidence, snapshotted into
// the notes with an environment stamp. Correctness is enforced separately by
// is-record.alternatives.test.ts.

function run(isAccepted: (value: unknown) => boolean): void {
  for (const input of RECORD_INPUTS) {
    isAccepted(input);
  }
}

test('isRecord', async ({ bench }) => {
  await bench.compare(
    bench('isRecord (chosen)', () => {
      run(isRecord);
    }),
    bench('walk the prototype chain to its root', () => {
      run(isRecordWalkPrototype);
    }),
  );
});
