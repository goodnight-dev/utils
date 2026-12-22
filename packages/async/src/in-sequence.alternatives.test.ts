import { describe, expect, it } from 'vitest';

import {
  addIndex,
  ASYNC_INPUTS,
  collect,
  ITEMS,
  SETTLED,
  STEP_ERROR,
  traced,
} from './async.fixtures';
import { inSequence } from './in-sequence';
import {
  inSequenceForAwait,
  inSequenceYieldAwait,
} from './in-sequence.alternatives';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. For a sequence function the output
// is more than the results: it is also what was pulled, when each step ran, and
// whether the source was closed, which the traced sources check.
describe('inSequence alternatives', () => {
  /**
   * A candidate, as the corpus (numbers) and the traced sources (strings)
   * call it.
   */
  type Candidate = Run<number> & Run<string>;

  type Run<T> = (
    items: Readonly<AsyncIterable<T> | Iterable<T>>,
    step: (item: T, index: number) => Promise<T>,
  ) => AsyncIterable<T>;

  // `inSequenceForAwait` differs from the chosen implementation only on items
  // that are promises (below), so on this corpus it is correct.
  const candidates: Readonly<Record<string, Candidate>> = {
    inSequenceForAwait,
    inSequenceYieldAwait,
  };

  describe.each(Object.entries(candidates))('%s', (_name, candidate) => {
    it.each(ASYNC_INPUTS)(
      'matches inSequence over the $name',
      async ({ items }) => {
        const actual = candidate(items(), addIndex);
        const expected = inSequence(items(), addIndex);

        await expect(collect(actual)).resolves.toStrictEqual(
          await collect(expected),
        );
      },
    );

    it.each([
      { isAsync: false, kind: 'a synchronous source' },
      { isAsync: true, kind: 'an async source' },
    ])(
      'matches inSequence’s pulls, steps, and closing when the loop is left early, over $kind',
      async ({ isAsync }) => {
        const actual = traced(ITEMS, { isAsync });
        const expected = traced(ITEMS, { isAsync });

        for await (const result of candidate(actual.items, actual.step)) {
          actual.record(`take ${result}`);
          if (result === 'a0') {
            break;
          }
        }
        for await (const result of inSequence(expected.items, expected.step)) {
          expected.record(`take ${result}`);
          if (result === 'a0') {
            break;
          }
        }

        expect(actual.events).toStrictEqual(expected.events);
      },
    );

    it.each([
      { isAsync: false, kind: 'a synchronous source' },
      { isAsync: true, kind: 'an async source' },
    ])(
      'matches inSequence when a step fails, over $kind',
      async ({ isAsync }) => {
        const actual = traced(ITEMS, { failingItem: 'b', isAsync });
        const expected = traced(ITEMS, { failingItem: 'b', isAsync });

        await expect(
          collect(candidate(actual.items, actual.step)),
        ).rejects.toBe(STEP_ERROR);
        await expect(
          collect(inSequence(expected.items, expected.step)),
        ).rejects.toBe(STEP_ERROR);
        expect(actual.events).toStrictEqual(expected.events);
      },
    );
  });

  it('inSequenceForAwait is disqualified: it awaits items that are promises before the step sees them', async () => {
    const promise = Promise.resolve('a');
    const isPromiseItem = async (item: unknown): Promise<boolean> => {
      await SETTLED;
      return item === promise;
    };
    const actual = inSequenceForAwait([promise], isPromiseItem);
    const expected = inSequence([promise], isPromiseItem);

    await expect(collect(actual)).resolves.toStrictEqual([false]);
    await expect(collect(expected)).resolves.toStrictEqual([true]);
  });
});
