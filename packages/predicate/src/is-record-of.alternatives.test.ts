import { describe, expect, it } from 'vitest';

import { isRecordOf } from './is-record-of';
import {
  isRecordOfForIn,
  isRecordOfKeys,
  isRecordOfLooseObject,
  isRecordOfValuesForOf,
} from './is-record-of.alternatives';
import { isString, RECORD_OF_INPUTS } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isRecordOf alternatives', () => {
  const correct = { isRecordOfForIn, isRecordOfKeys, isRecordOfValuesForOf };

  it.each(Object.entries(correct))(
    '%s matches isRecordOf across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds a null-prototype object, which has no
      // `toString`, so stringifying it for the message would throw.
      for (const [index, input] of RECORD_OF_INPUTS.entries()) {
        expect(candidate(input, isString), `input #${String(index)}`).toBe(
          isRecordOf(input, isString),
        );
      }
    },
  );

  it('isRecordOfLooseObject is disqualified — it accepts an object that is not plain', () => {
    // A `Map` keeps its entries out of its own properties, so it has no values
    // to fail, and the looser test lets it through.
    const map: unknown = new Map([['a', 'x']]);
    expect(isRecordOf(map, isString)).toBe(false);
    expect(isRecordOfLooseObject(map, isString)).toBe(true);
  });
});
