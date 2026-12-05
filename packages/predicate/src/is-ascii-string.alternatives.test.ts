import { describe, expect, it } from 'vitest';

import {
  isAsciiStringCoercing,
  isAsciiStringEvery,
  isAsciiStringForLoop,
  isAsciiStringWhileCachedLength,
} from './is-ascii-string.alternatives';
import { isAsciiString } from './is-ascii-string';
import { ASCII_INPUTS } from './predicate.fixtures';

describe('isAsciiString alternatives', () => {
  const correct = {
    isAsciiStringForLoop,
    isAsciiStringWhileCachedLength,
    isAsciiStringEvery,
  };

  for (const [name, fn] of Object.entries(correct)) {
    it(`${name} matches isAsciiString across the corpus`, () => {
      // Label by index: the corpus holds a symbol, which cannot be implicitly
      // converted to a string for the message.
      ASCII_INPUTS.forEach((input, index) => {
        expect(fn(input), `input #${String(index)}`).toBe(isAsciiString(input));
      });
    });
  }

  it('isAsciiStringCoercing is disqualified — it passes non-strings', () => {
    // `null` is not a string, but its string form `'null'` is ASCII, so the
    // unguarded regex reports it as an ASCII string. The same holds for
    // `undefined`, `42`, `true`, `{}`, and `['abc']`.
    expect(isAsciiStringCoercing(null)).not.toBe(isAsciiString(null));
  });
});
