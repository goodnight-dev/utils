import { describe, expect, it } from 'vitest';

import { isAsciiString } from './is-ascii-string';
import {
  isAsciiStringCoercing,
  isAsciiStringEvery,
  isAsciiStringForLoop,
  isAsciiStringWhileCachedLength,
} from './is-ascii-string.alternatives';
import { ASCII_INPUTS } from './predicate.fixtures';

describe('isAsciiString alternatives', () => {
  const correct = {
    isAsciiStringEvery,
    isAsciiStringForLoop,
    isAsciiStringWhileCachedLength,
  };

  for (const [name, candidate] of Object.entries(correct)) {
    it(`${name} matches isAsciiString across the corpus`, () => {
      // Label by index: the corpus holds a symbol, which cannot be implicitly
      // converted to a string for the message.
      for (const [index, input] of ASCII_INPUTS.entries()) {
        expect(candidate(input), `input #${String(index)}`).toBe(
          isAsciiString(input),
        );
      }
    });
  }

  it('isAsciiStringCoercing is disqualified — it passes non-strings', () => {
    // `null` is not a string, but its string form `'null'` is ASCII, so the
    // unguarded regex reports it as an ASCII string. The same holds for
    // `undefined`, `42`, `true`, `{}`, and `['abc']`.
    // eslint-disable-next-line unicorn/no-null -- null is the input under test
    expect(isAsciiStringCoercing(null)).not.toBe(isAsciiString(null));
  });
});
