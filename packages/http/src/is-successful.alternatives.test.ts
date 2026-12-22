import { describe, expect, it, vi } from 'vitest';

import { HttpStatus } from './http-status';
import { FRACTIONAL_STATUS, PARITY_INPUTS } from './http.fixtures';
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

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isSuccessful alternatives', () => {
  const correct = {
    isSuccessfulBitwiseOr,
    isSuccessfulFirstDigit,
    isSuccessfulIsInteger,
    isSuccessfulRangeFirst,
    isSuccessfulTypeofFirst,
  };

  it.each(Object.entries(correct))(
    '%s matches isSuccessful across the corpus',
    (_name, candidate) => {
      for (const input of PARITY_INPUTS) {
        expect(candidate(input), String(input)).toBe(isSuccessful(input));
      }
    },
  );

  it('isSuccessfulBitwiseOr and isSuccessfulRangeFirst convert a non-number before rejecting it', () => {
    for (const candidate of [isSuccessfulBitwiseOr, isSuccessfulRangeFirst]) {
      const valueOf = vi.fn<() => number>(() => HttpStatus.OK);

      // @ts-expect-error: the value is outside the parameter's type on purpose
      expect(candidate({ valueOf })).toBe(false);
      expect(valueOf).toHaveBeenCalledWith();
    }
  });

  it('isSuccessfulRangeOnly and isSuccessfulTruncated are disqualified — they accept a fraction', () => {
    // 250.5 is inside the 2xx range but is not a status code.
    expect(isSuccessful(FRACTIONAL_STATUS)).toBe(false);
    expect(isSuccessfulRangeOnly(FRACTIONAL_STATUS)).toBe(true);
    expect(isSuccessfulTruncated(FRACTIONAL_STATUS)).toBe(true);
  });
});
