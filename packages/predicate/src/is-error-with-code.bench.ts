import { test } from 'vitest';

import { isErrorWithCode } from './is-error-with-code';
import {
  isErrorWithCodeAtLoad,
  isErrorWithCodeIn,
  isErrorWithCodeInstanceof,
  isErrorWithCodeShape,
  isErrorWithCodeTag,
} from './is-error-with-code.alternatives';
import { ERROR_CODE, ERROR_WITH_CODE_INPUTS } from './predicate.fixtures';

// Evidence for the claims in is-error-with-code.md. Run with `pnpm bench`. Not a
// CI gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-error-with-code.alternatives.test.ts.

type Check = (value: unknown, code?: string) => boolean;

// Each input is checked for the corpus's code and for any code, as callers use
// the guard both ways.
function run(isAccepted: Check): () => void {
  return () => {
    for (const input of ERROR_WITH_CODE_INPUTS) {
      isAccepted(input, ERROR_CODE);
      isAccepted(input);
    }
  };
}

test('isErrorWithCode — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench(
      'isErrorWithCode (chosen: Error.isError, looked for in each call)',
      run(isErrorWithCode),
    ),
    bench('Error.isError, looked for once at load', run(isErrorWithCodeAtLoad)),
    bench('the code read through in', run(isErrorWithCodeIn)),
  );
});

test('isErrorWithCode — reference only (wrong on another realm, a tag, or a shape; never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench(
      'isErrorWithCode (chosen: Error.isError, looked for in each call)',
      run(isErrorWithCode),
    ),
    bench('instanceof Error', run(isErrorWithCodeInstanceof)),
    bench('the toString tag', run(isErrorWithCodeTag)),
    bench('a name and a message', run(isErrorWithCodeShape)),
  );
});
