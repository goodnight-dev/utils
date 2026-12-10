import { test } from 'vitest';

import { addIndex, ASYNC_INPUTS } from './async.fixtures';
import { mapInSequence } from './map-in-sequence';
import {
  mapInSequenceFromAsync,
  mapInSequenceFromAsyncGenerator,
  mapInSequenceOwnLoops,
  mapInSequenceViaGenerator,
} from './map-in-sequence.alternatives';

// Evidence for the claims in map-in-sequence.md. Run with `pnpm bench`. Not a
// CI gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by map-in-sequence.alternatives.test.ts.

type Run = (
  items: Readonly<AsyncIterable<number> | Iterable<number>>,
  step: (item: number, index: number) => Promise<number>,
) => Promise<number[]>;

async function run(candidate: Run): Promise<void> {
  for (const input of ASYNC_INPUTS) {
    // eslint-disable-next-line no-await-in-loop -- one source at a time, as a caller runs them
    await candidate(input.items(), addIndex);
  }
}

test('mapInSequence — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('mapInSequence (chosen: the shared loop)', async () => {
      await run(mapInSequence);
    }),
    bench('its own loops', async () => {
      await run(mapInSequenceOwnLoops);
    }),
    bench('for await over inSequence', async () => {
      await run(mapInSequenceViaGenerator);
    }),
    bench('Array.fromAsync(inSequence(…))', async () => {
      await run(mapInSequenceFromAsyncGenerator);
    }),
  );
});

test('mapInSequence — reference only (awaits promise items, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('mapInSequence (chosen: the shared loop)', async () => {
      await run(mapInSequence);
    }),
    bench('Array.fromAsync(items, step)', async () => {
      await run(mapInSequenceFromAsync);
    }),
  );
});
