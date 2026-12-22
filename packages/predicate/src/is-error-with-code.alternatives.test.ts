import { describe, expect, it } from 'vitest';

import { isErrorWithCode } from './is-error-with-code';
import {
  isErrorWithCodeAtLoad,
  isErrorWithCodeIn,
  isErrorWithCodeInstanceof,
  isErrorWithCodeShape,
  isErrorWithCodeTag,
} from './is-error-with-code.alternatives';
import { ERROR_CODE, ERROR_WITH_CODE_INPUTS } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isErrorWithCode alternatives', () => {
  const correct = { isErrorWithCodeAtLoad, isErrorWithCodeIn };

  it.each(Object.entries(correct))(
    '%s matches isErrorWithCode across the corpus, with a code and without one',
    (_name, candidate) => {
      // Label by index: an error's string form does not tell the inputs apart.
      for (const [index, input] of ERROR_WITH_CODE_INPUTS.entries()) {
        const label = `input #${String(index)}`;
        expect(candidate(input, ERROR_CODE), label).toBe(
          isErrorWithCode(input, ERROR_CODE),
        );
        expect(candidate(input), label).toBe(isErrorWithCode(input));
      }
    },
  );

  it('isErrorWithCodeInstanceof is disqualified — it misses an error from another realm', () => {
    // Its prototype chain skips this realm's `Error.prototype`, as another
    // realm's error does.
    const foreign: unknown = Object.setPrototypeOf(
      Object.assign(new Error('made in another realm'), { code: ERROR_CODE }),
      Object.prototype,
    );
    expect(isErrorWithCode(foreign, ERROR_CODE)).toBe(true);
    expect(isErrorWithCodeInstanceof(foreign, ERROR_CODE)).toBe(false);
  });

  it('isErrorWithCodeShape is disqualified — it passes a plain object shaped like an error', () => {
    const shaped: unknown = {
      code: ERROR_CODE,
      message: 'shaped like one',
      name: 'Error',
    };
    expect(isErrorWithCode(shaped, ERROR_CODE)).toBe(false);
    expect(isErrorWithCodeShape(shaped, ERROR_CODE)).toBe(true);
  });

  it('isErrorWithCodeTag is disqualified — it misses an error with a tag of its own, and passes a spoof', () => {
    const tagged: unknown = Object.defineProperty(
      Object.assign(new Error('tagged'), { code: ERROR_CODE }),
      Symbol.toStringTag,
      { value: 'TaggedError' },
    );
    const spoof: unknown = { code: ERROR_CODE, [Symbol.toStringTag]: 'Error' };
    expect(isErrorWithCode(tagged, ERROR_CODE)).toBe(true);
    expect(isErrorWithCodeTag(tagged, ERROR_CODE)).toBe(false);
    expect(isErrorWithCode(spoof, ERROR_CODE)).toBe(false);
    expect(isErrorWithCodeTag(spoof, ERROR_CODE)).toBe(true);
  });
});
