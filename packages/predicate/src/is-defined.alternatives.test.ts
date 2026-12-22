import { describe, expect, it } from 'vitest';

import { isDefined } from './is-defined';
import {
  isDefinedLooseEquality,
  isDefinedTruthy,
  isDefinedTypeof,
} from './is-defined.alternatives';
import { DEFINED_INPUTS } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isDefined alternatives', () => {
  // `isDefinedLooseEquality` and `isDefinedTypeof` differ from the chosen
  // implementation only on `document.all`, which does not exist in Node, so on
  // this corpus they are correct. Their rejection is argued in is-defined.md.
  const correct = { isDefinedLooseEquality, isDefinedTypeof };

  it.each(Object.entries(correct))(
    '%s matches isDefined across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds a symbol, which cannot be implicitly
      // converted to a string for the message.
      for (const [index, input] of DEFINED_INPUTS.entries()) {
        expect(candidate(input), `input #${String(index)}`).toBe(
          isDefined(input),
        );
      }
    },
  );

  it('isDefinedTruthy is disqualified — it drops falsy defined values', () => {
    // `0` is defined but falsy, so a truthiness check reports it as undefined.
    // The same holds for `-0`, `NaN`, `0n`, `''`, and `false`.
    const zero: unknown = 0;
    expect(isDefinedTruthy(zero)).not.toBe(isDefined(zero));
  });
});
