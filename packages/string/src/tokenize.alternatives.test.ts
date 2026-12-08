import { describe, expect, it } from 'vitest';

import { TOKENIZE_INPUTS } from './string.fixtures';
import { tokenize } from './tokenize';
import {
  tokenizeCodePointAt,
  tokenizeNaiveSpace,
  tokenizeNonAsciiHelper,
  tokenizeNonAsciiSet,
  tokenizeSplitFilter,
  tokenizeTrimSplit,
  tokenizeWhitespaceHelper,
} from './tokenize.alternatives';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('tokenize alternatives', () => {
  const correct = {
    tokenizeCodePointAt,
    tokenizeNonAsciiHelper,
    tokenizeNonAsciiSet,
    tokenizeSplitFilter,
    tokenizeTrimSplit,
    tokenizeWhitespaceHelper,
  };

  for (const [name, candidate] of Object.entries(correct)) {
    it(`${name} matches tokenize across the corpus`, () => {
      for (const input of TOKENIZE_INPUTS) {
        expect(candidate(input), input).toStrictEqual(tokenize(input));
      }
    });
  }

  it('tokenizeNaiveSpace is disqualified — it only splits on the space character', () => {
    // It ignores tab / newline / Unicode whitespace; benchmarked for reference
    // only, and never a shippable candidate.
    expect(tokenizeNaiveSpace('a\tb')).not.toStrictEqual(tokenize('a\tb'));
  });
});
