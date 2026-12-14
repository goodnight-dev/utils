import { test } from 'vitest';

import { HTTP_INPUTS } from './http.fixtures';
import { isSuccessful } from './is-successful';
import {
  isSuccessfulBitwiseOr,
  isSuccessfulFirstDigit,
  isSuccessfulIsInteger,
  isSuccessfulRangeFirst,
  isSuccessfulRangeOnly,
  isSuccessfulTruncated,
  isSuccessfulTypeofFirst,
} from './is-successful.alternatives';

// Evidence for the claims in is-successful.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-successful.alternatives.test.ts. The other four class
// predicates have isSuccessful's shape, so this stands for them too.

// Counts the statuses a candidate accepts and returns the count. A predicate
// this small, inlined, with its result unread, is work V8 may drop altogether;
// a count that leaves the function keeps every call's result in use.
function run(isInClass: (status: number) => boolean): number {
  let accepted = 0;
  for (const status of HTTP_INPUTS) {
    if (isInClass(status)) {
      accepted += 1;
    }
  }
  return accepted;
}

test('isSuccessful — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('isSuccessful (chosen: safe-integer check, then range)', () =>
      run(isSuccessful),
    ),
    bench('Number.isInteger, then range', () => run(isSuccessfulIsInteger)),
    bench('range, then safe-integer check', () => run(isSuccessfulRangeFirst)),
    bench('typeof guard, range, then safe-integer check', () =>
      run(isSuccessfulTypeofFirst),
    ),
    bench('bitwise OR integer check, then range', () =>
      run(isSuccessfulBitwiseOr),
    ),
    bench('safe-integer check, then first digit', () =>
      run(isSuccessfulFirstDigit),
    ),
  );
});

test('isSuccessful — disqualified (they accept 250.5), for reference', async ({
  bench,
}) => {
  await bench.compare(
    bench('isSuccessful (chosen)', () => run(isSuccessful)),
    bench('range alone, no integer check', () => run(isSuccessfulRangeOnly)),
    bench('first digit, no integer check (the port)', () =>
      run(isSuccessfulTruncated),
    ),
  );
});
