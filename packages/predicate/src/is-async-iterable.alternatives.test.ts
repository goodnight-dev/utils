import { describe, expect, it } from 'vitest';

import { isAsyncIterable } from './is-async-iterable';
import {
  isAsyncIterableDirectRead,
  isAsyncIterableObjectCoerce,
  isAsyncIterableObjectsOnly,
  isAsyncIterableTypeofObject,
} from './is-async-iterable.alternatives';
import { ASYNC_ITERABLE_INPUTS } from './predicate.fixtures';

const ASYNC_ITERABLE_FUNCTION = Object.assign((): undefined => undefined, {
  async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
    /* no-op */
  },
});

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. This also keeps the checked-in
// alternatives from silently bit-rotting.
describe('isAsyncIterable alternatives', () => {
  const correct = { isAsyncIterableDirectRead, isAsyncIterableObjectCoerce };

  it.each(Object.entries(correct))(
    '%s matches isAsyncIterable across the corpus',
    (_name, candidate) => {
      // Label by index: the corpus holds objects, which would print as
      // `[object Object]` in the message.
      for (const [index, input] of ASYNC_ITERABLE_INPUTS.entries()) {
        expect(candidate(input), `input #${String(index)}`).toBe(
          isAsyncIterable(input),
        );
      }
    },
  );

  it("isAsyncIterableObjectsOnly is disqualified — it ignores a method on a primitive's prototype", () => {
    // As a polyfill might, give every string an async iterator, then take it
    // away again. `for await` would use it, and so does the chosen guard.
    // eslint-disable-next-line no-extend-native -- the test adds the method to a built-in prototype to show the divergence, and removes it below
    Object.defineProperty(String.prototype, Symbol.asyncIterator, {
      configurable: true,
      value: ASYNC_ITERABLE_FUNCTION[Symbol.asyncIterator],
    });
    try {
      expect(isAsyncIterable('hello')).toBe(true);
      expect(isAsyncIterableObjectsOnly('hello')).toBe(false);
    } finally {
      Reflect.deleteProperty(String.prototype, Symbol.asyncIterator);
    }
    expect(isAsyncIterable('hello')).toBe(false);
  });

  it('isAsyncIterableTypeofObject is disqualified — it drops a function that carries the method', () => {
    // `typeof` calls it a 'function', so the object guard rejects a value
    // that `for await` drives. Documented for reference only; never a
    // shippable candidate.
    expect(isAsyncIterable(ASYNC_ITERABLE_FUNCTION)).toBe(true);
    expect(isAsyncIterableTypeofObject(ASYNC_ITERABLE_FUNCTION)).toBe(false);
  });
});
