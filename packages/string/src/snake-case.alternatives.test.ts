import { describe, expect, it } from 'vitest';

import { snakeCase } from './snake-case';
import {
  snakeCaseAsciiOnly,
  snakeCaseCodePointLookahead,
  snakeCaseCodePointLoop,
  snakeCaseRegex,
  snakeCaseWordStartParameters,
} from './snake-case.alternatives';
import { STRING_INPUTS } from './string.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('snakeCase alternatives', () => {
  const correct = {
    snakeCaseCodePointLookahead,
    snakeCaseCodePointLoop,
    snakeCaseRegex,
    snakeCaseWordStartParameters,
  };

  it.each(Object.entries(correct))(
    '%s matches snakeCase across the corpus',
    (_name, candidate) => {
      for (const input of STRING_INPUTS) {
        expect(candidate(input), input).toBe(snakeCase(input));
      }
    },
  );

  it('snakeCaseAsciiOnly is disqualified — it is not Unicode-correct', () => {
    expect(snakeCaseAsciiOnly('héllo wörld')).not.toBe(
      snakeCase('héllo wörld'),
    );
  });
});
