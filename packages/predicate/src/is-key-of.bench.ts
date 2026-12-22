import { test } from 'vitest';

import { isKeyOf } from './is-key-of';
import {
  isKeyOfHasOwn,
  isKeyOfIn,
  isKeyOfKeys,
} from './is-key-of.alternatives';
import { KEY_OF_INPUTS, KEY_OF_OBJECT } from './predicate.fixtures';

// Evidence for the claims in is-key-of.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-key-of.alternatives.test.ts.

type Check = (value: unknown, keyed: object) => boolean;

function run(isAccepted: Check): () => void {
  return () => {
    for (const input of KEY_OF_INPUTS) {
      isAccepted(input, KEY_OF_OBJECT);
    }
  };
}

test('isKeyOf — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('isKeyOf (chosen: hasOwnProperty.call)', run(isKeyOf)),
    bench('Object.hasOwn', run(isKeyOfHasOwn)),
  );
});

test('isKeyOf — reference only (inherited or hidden keys wrong, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench('isKeyOf (chosen: hasOwnProperty.call)', run(isKeyOf)),
    bench('in', run(isKeyOfIn)),
    bench('Object.keys and includes', run(isKeyOfKeys)),
  );
});
