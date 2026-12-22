import { describe, expect, it } from 'vitest';

import { isIterable } from './is-iterable';
import {
  isIterableDirectRead,
  isIterableObjectCoerce,
  isIterableTypeofObject,
} from './is-iterable.alternatives';
import { ITERABLE_INPUTS } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isIterable alternatives', () => {
  const correct = { isIterableDirectRead, isIterableObjectCoerce };

  it.each(Object.entries(correct))(
    '%s matches isIterable across the corpus',
    (_name, candidate) => {
      for (const [index, input] of ITERABLE_INPUTS.entries()) {
        expect(candidate(input), `input #${String(index)}`).toBe(
          isIterable(input),
        );
      }
    },
  );

  it('isIterableTypeofObject is disqualified — it drops strings', () => {
    // `typeof 'hello' === 'string'`, not 'object', so the object-guard reports
    // strings as non-iterable even though they satisfy the iterable protocol.
    // Benchmarked/documented for reference only; never a shippable candidate.
    expect(isIterableTypeofObject('hello')).not.toBe(isIterable('hello'));
  });
});
