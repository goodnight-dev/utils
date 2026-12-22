import { describe, expect, it } from 'vitest';

import { isArrayOf } from './is-array-of';
import {
  isArrayOfEvery,
  isArrayOfForOf,
  isArrayOfIndexLoop,
} from './is-array-of.alternatives';
import { ARRAY_OF_INPUTS, isString } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isArrayOf alternatives', () => {
  const correct = { isArrayOfForOf, isArrayOfIndexLoop };

  it.each(Object.entries(correct))(
    '%s matches isArrayOf across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds objects, which would print as
      // `[object Object]` in the message.
      for (const [index, input] of ARRAY_OF_INPUTS.entries()) {
        expect(candidate(input, isString), `input #${String(index)}`).toBe(
          isArrayOf(input, isString),
        );
      }
    },
  );

  it('isArrayOfEvery is disqualified — it skips a hole', () => {
    // `every` never calls its callback for a hole, so the hole's `undefined`
    // goes unchecked and the array passes as an array of strings.
    // eslint-disable-next-line no-sparse-arrays -- the hole is the case under test
    const sparse: unknown = [, 'a'];
    expect(isArrayOf(sparse, isString)).toBe(false);
    expect(isArrayOfEvery(sparse, isString)).toBe(true);
  });
});
