import { describe, expect, it } from 'vitest';

import { capitalize } from './capitalize';
import {
  capitalizeCharAt,
  capitalizeCodePointAt,
  capitalizeSegmenter,
  capitalizeSurrogateMask,
} from './capitalize.alternatives';
import { STRING_INPUTS } from './string.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('capitalize alternatives', () => {
  const correct = {
    capitalizeCodePointAt,
    capitalizeSegmenter,
    capitalizeSurrogateMask,
  };

  for (const [name, candidate] of Object.entries(correct)) {
    it(`${name} matches capitalize across the corpus`, () => {
      for (const input of STRING_INPUTS) {
        expect(candidate(input), input).toBe(capitalize(input));
      }
    });
  }

  it('capitalizeCharAt is disqualified — it skips astral first letters', () => {
    // The old implementation; benchmarked for reference only, to price the
    // fix, and never a shippable candidate.
    expect(capitalizeCharAt('𐐼𐐯𐑅𐐨𐑉𐐯𐐻')).not.toBe(capitalize('𐐼𐐯𐑅𐐨𐑉𐐯𐐻'));
  });
});
