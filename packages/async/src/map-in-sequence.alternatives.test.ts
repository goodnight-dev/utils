import { describe, expect, it } from 'vitest';

import {
  addIndex,
  ASYNC_INPUTS,
  ITEMS,
  SETTLED,
  STEP_ERROR,
  traced,
} from './async.fixtures';
import { mapInSequence } from './map-in-sequence';
import {
  mapInSequenceFromAsync,
  mapInSequenceFromAsyncGenerator,
  mapInSequenceOwnLoops,
  mapInSequenceViaGenerator,
} from './map-in-sequence.alternatives';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. For a sequence function the output
// is more than the results: it is also what was pulled, when each step ran, and
// whether the source was closed, which the traced sources check.
describe('mapInSequence alternatives', () => {
  /**
   * A candidate, as the corpus (numbers) and the traced sources (strings)
   * call it.
   */
  type Candidate = Run<number> & Run<string>;

  type Run<T> = (
    items: Readonly<AsyncIterable<T> | Iterable<T>>,
    step: (item: T, index: number) => Promise<T>,
  ) => Promise<T[]>;

  // `mapInSequenceFromAsync` differs from the chosen implementation only on
  // items that are promises (below), so on this corpus it is correct.
  const candidates: Readonly<Record<string, Candidate>> = {
    mapInSequenceFromAsync,
    mapInSequenceFromAsyncGenerator,
    mapInSequenceOwnLoops,
    mapInSequenceViaGenerator,
  };

  describe.each(Object.entries(candidates))('%s', (_name, candidate) => {
    it.each(ASYNC_INPUTS)(
      'matches mapInSequence over the $name',
      async ({ items }) => {
        const actual = candidate(items(), addIndex);
        const expected = mapInSequence(items(), addIndex);

        await expect(actual).resolves.toStrictEqual(await expected);
      },
    );

    it.each([
      { isAsync: false, kind: 'a synchronous source' },
      { isAsync: true, kind: 'an async source' },
    ])(
      'matches mapInSequence’s pulls, steps, and closing over $kind',
      async ({ isAsync }) => {
        const actual = traced(ITEMS, { isAsync });
        const expected = traced(ITEMS, { isAsync });

        await expect(
          candidate(actual.items, actual.step),
        ).resolves.toStrictEqual(
          await mapInSequence(expected.items, expected.step),
        );
        expect(actual.events).toStrictEqual(expected.events);
      },
    );

    it.each([
      { isAsync: false, kind: 'a synchronous source' },
      { isAsync: true, kind: 'an async source' },
    ])(
      'matches mapInSequence when a step fails, over $kind',
      async ({ isAsync }) => {
        const actual = traced(ITEMS, { failingItem: 'b', isAsync });
        const expected = traced(ITEMS, { failingItem: 'b', isAsync });

        await expect(candidate(actual.items, actual.step)).rejects.toBe(
          STEP_ERROR,
        );
        await expect(mapInSequence(expected.items, expected.step)).rejects.toBe(
          STEP_ERROR,
        );
        expect(actual.events).toStrictEqual(expected.events);
      },
    );
  });

  it('mapInSequenceFromAsync is disqualified: it awaits items that are promises before the step sees them', async () => {
    const promise = Promise.resolve('a');
    const isPromiseItem = async (item: unknown): Promise<boolean> => {
      await SETTLED;
      return item === promise;
    };

    await expect(
      mapInSequenceFromAsync([promise], isPromiseItem),
    ).resolves.toStrictEqual([false]);
    await expect(
      mapInSequence([promise], isPromiseItem),
    ).resolves.toStrictEqual([true]);
  });
});
