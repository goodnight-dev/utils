import { test } from 'vitest';

import { addIndex, ASYNC_INPUTS, collect } from './async.fixtures';
import { inSequence } from './in-sequence';
import {
  inSequenceForAwait,
  inSequenceYieldAwait,
} from './in-sequence.alternatives';

// Evidence for the claims in in-sequence.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by in-sequence.alternatives.test.ts.

type Run = (
  items: Readonly<AsyncIterable<number> | Iterable<number>>,
  step: (item: number, index: number) => Promise<number>,
) => AsyncIterable<number>;

async function run(candidate: Run): Promise<void> {
  for (const input of ASYNC_INPUTS) {
    // eslint-disable-next-line no-await-in-loop -- one source at a time, as a caller drains them
    await collect(candidate(input.items(), addIndex));
  }
}

test('inSequence — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('inSequence (chosen: yield the step’s promise)', async () => {
      await run(inSequence);
    }),
    bench('yield await', async () => {
      await run(inSequenceYieldAwait);
    }),
  );
});

test('inSequence — reference only (awaits promise items, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench(
      'inSequence (chosen: for...of for a synchronous source)',
      async () => {
        await run(inSequence);
      },
    ),
    bench('for await over every source', async () => {
      await run(inSequenceForAwait);
    }),
  );
});
