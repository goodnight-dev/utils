import { test } from 'vitest';

import { isDefined } from './is-defined';
import {
  isDefinedLooseEquality,
  isDefinedTypeof,
} from './is-defined.alternatives';
import { DEFINED_INPUTS } from './predicate.fixtures';

// Evidence for the claims in is-defined.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-defined.alternatives.test.ts.

function run(isAccepted: (value: unknown) => boolean): void {
  for (const input of DEFINED_INPUTS) {
    isAccepted(input);
  }
}

test('isDefined', async ({ bench }) => {
  await bench.compare(
    bench('isDefined (chosen)', () => {
      run(isDefined);
    }),
    bench('loose equality (!= null)', () => {
      run(isDefinedLooseEquality);
    }),
    bench('typeof undefined + null', () => {
      run(isDefinedTypeof);
    }),
  );
});
