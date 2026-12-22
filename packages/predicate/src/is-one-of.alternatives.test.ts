import { describe, expect, it } from 'vitest';

import { isOneOf } from './is-one-of';
import {
  isOneOfIndexOf,
  isOneOfLoop,
  isOneOfObjectIs,
  isOneOfSet,
} from './is-one-of.alternatives';
import { ONE_OF_ALLOWED, ONE_OF_INPUTS } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isOneOf alternatives', () => {
  const correct = { isOneOfLoop, isOneOfSet };

  it.each(Object.entries(correct))(
    '%s matches isOneOf across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds a symbol, which cannot be implicitly
      // converted to a string for the message.
      for (const [index, input] of ONE_OF_INPUTS.entries()) {
        expect(
          candidate(input, ONE_OF_ALLOWED),
          `input #${String(index)}`,
        ).toBe(isOneOf(input, ONE_OF_ALLOWED));
      }
    },
  );

  it('isOneOfIndexOf is disqualified — it never finds an allowed NaN', () => {
    const notANumber: unknown = NaN;
    expect(isOneOf(notANumber, ONE_OF_ALLOWED)).toBe(true);
    expect(isOneOfIndexOf(notANumber, ONE_OF_ALLOWED)).toBe(false);
  });

  it('isOneOfObjectIs is disqualified — it tells -0 from 0', () => {
    const negativeZero: unknown = -0;
    expect(isOneOf(negativeZero, ONE_OF_ALLOWED)).toBe(true);
    expect(isOneOfObjectIs(negativeZero, ONE_OF_ALLOWED)).toBe(false);
  });
});
