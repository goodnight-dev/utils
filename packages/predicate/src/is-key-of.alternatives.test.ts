import { describe, expect, it } from 'vitest';

import { isKeyOf } from './is-key-of';
import {
  isKeyOfHasOwn,
  isKeyOfIn,
  isKeyOfKeys,
} from './is-key-of.alternatives';
import { KEY_OF_INPUTS, KEY_OF_OBJECT } from './predicate.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isKeyOf alternatives', () => {
  const correct = { isKeyOfHasOwn };

  it.each(Object.entries(correct))(
    '%s matches isKeyOf across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds a symbol, which cannot be implicitly
      // converted to a string for the message.
      for (const [index, input] of KEY_OF_INPUTS.entries()) {
        expect(candidate(input, KEY_OF_OBJECT), `input #${String(index)}`).toBe(
          isKeyOf(input, KEY_OF_OBJECT),
        );
      }
    },
  );

  it('isKeyOfIn is disqualified — it finds a name the object only inherits', () => {
    const inherited: unknown = 'toString';
    expect(isKeyOf(inherited, KEY_OF_OBJECT)).toBe(false);
    expect(isKeyOfIn(inherited, KEY_OF_OBJECT)).toBe(true);
  });

  it('isKeyOfKeys is disqualified — it misses an own key that is not enumerable', () => {
    const hidden: unknown = 'hidden';
    expect(isKeyOf(hidden, KEY_OF_OBJECT)).toBe(true);
    expect(isKeyOfKeys(hidden, KEY_OF_OBJECT)).toBe(false);
  });
});
