import { test } from 'vitest';

import { addIndex, ASYNC_INPUTS } from './async.fixtures';
import { forEachInSequence } from './for-each-in-sequence';
import {
  forEachInSequencePromiseChain,
  forEachInSequenceViaGenerator,
} from './for-each-in-sequence.alternatives';

// Evidence for the claims in for-each-in-sequence.md. Run with `pnpm bench`.
// Not a CI gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by for-each-in-sequence.alternatives.test.ts.

type Run = (
  items: Readonly<AsyncIterable<number> | Iterable<number>>,
  step: (item: number, index: number) => Promise<number>,
) => Promise<void>;

async function run(candidate: Run): Promise<void> {
  for (const input of ASYNC_INPUTS) {
    // eslint-disable-next-line no-await-in-loop -- one source at a time, as a caller runs them
    await candidate(input.items(), addIndex);
  }
}

test('forEachInSequence — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('forEachInSequence (chosen: the shared loop)', async () => {
      await run(forEachInSequence);
    }),
    bench('for await over inSequence', async () => {
      await run(forEachInSequenceViaGenerator);
    }),
  );
});

test('forEachInSequence — reference only (pulls every item up front, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('forEachInSequence (chosen: the shared loop)', async () => {
      await run(forEachInSequence);
    }),
    bench('promise chain', async () => {
      await run(forEachInSequencePromiseChain);
    }),
  );
});
