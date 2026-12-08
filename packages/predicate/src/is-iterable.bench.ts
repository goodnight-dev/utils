import { test } from 'vitest';

import { isIterable } from './is-iterable';
import { isIterableObjectCoerce } from './is-iterable.alternatives';
import { ITERABLE_INPUTS } from './predicate.fixtures';

// Evidence for the claim in is-iterable.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-iterable.alternatives.test.ts.

function run(isAccepted: (value: unknown) => boolean): void {
  for (const input of ITERABLE_INPUTS) {
    isAccepted(input);
  }
}

test('isIterable', async ({ bench }) => {
  await bench.compare(
    bench('isIterable (chosen)', () => {
      run(isIterable);
    }),
    bench('Symbol.iterator in Object(value)', () => {
      run(isIterableObjectCoerce);
    }),
  );
});
