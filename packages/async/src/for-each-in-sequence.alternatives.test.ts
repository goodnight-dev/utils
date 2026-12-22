import { describe, expect, it } from 'vitest';

import {
  ASYNC_INPUTS,
  ITEMS,
  SETTLED,
  STEP_ERROR,
  traced,
} from './async.fixtures';
import { forEachInSequence } from './for-each-in-sequence';
import {
  forEachInSequencePromiseChain,
  forEachInSequenceViaGenerator,
} from './for-each-in-sequence.alternatives';

type Run<T> = (
  items: Readonly<AsyncIterable<T> | Iterable<T>>,
  step: (item: T, index: number) => Promise<unknown>,
) => Promise<void>;

/**
 * The calls `run` makes over `items`, as `item@index` strings: the output of
 * a function whose results are discarded.
 *
 * @param run - The candidate or the chosen implementation.
 * @param items - The source to run it over.
 * @returns Each call's item and index, in the order the calls were made.
 */
async function callsOf(
  run: Run<number>,
  items: Readonly<AsyncIterable<number> | Iterable<number>>,
): Promise<string[]> {
  const calls: string[] = [];
  await run(items, async (item, index) => {
    await SETTLED;
    calls.push(`${String(item)}@${String(index)}`);
  });
  return calls;
}

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative only earns a place in the benchmark if it produces
// identical output across the whole corpus. For a sequence function the output
// is the calls it makes, and also what was pulled, when each step ran, and
// whether the source was closed, which the traced sources check.
describe('forEachInSequence alternatives', () => {
  /**
   * A candidate, as the corpus (numbers) and the traced sources (strings)
   * call it.
   */
  type Candidate = Run<number> & Run<string>;

  // `forEachInSequencePromiseChain` makes the same calls in the same order;
  // it differs in when it pulls the items (below), so on this corpus it is
  // correct.
  const candidates: Readonly<Record<string, Candidate>> = {
    forEachInSequencePromiseChain,
    forEachInSequenceViaGenerator,
  };

  describe.each(Object.entries(candidates))('%s', (_name, candidate) => {
    it.each(ASYNC_INPUTS)(
      'matches forEachInSequence over the $name',
      async ({ items }) => {
        const actual = callsOf(candidate, items());
        const expected = callsOf(forEachInSequence, items());

        await expect(actual).resolves.toStrictEqual(await expected);
      },
    );
  });

  it.each([
    { isAsync: false, kind: 'a synchronous source' },
    { isAsync: true, kind: 'an async source' },
  ])(
    'forEachInSequenceViaGenerator matches forEachInSequence’s pulls, steps, and closing when a step fails, over $kind',
    async ({ isAsync }) => {
      const actual = traced(ITEMS, { failingItem: 'b', isAsync });
      const expected = traced(ITEMS, { failingItem: 'b', isAsync });

      await expect(
        forEachInSequenceViaGenerator(actual.items, actual.step),
      ).rejects.toBe(STEP_ERROR);
      await expect(
        forEachInSequence(expected.items, expected.step),
      ).rejects.toBe(STEP_ERROR);
      expect(actual.events).toStrictEqual(expected.events);
    },
  );

  it('forEachInSequencePromiseChain is disqualified: it pulls every item before the first step settles', async () => {
    const actual = traced(ITEMS);
    const expected = traced(ITEMS);

    await forEachInSequencePromiseChain(actual.items, actual.step);
    await forEachInSequence(expected.items, expected.step);

    expect(actual.events.slice(0, ITEMS.length)).toStrictEqual([
      'pull a',
      'pull b',
      'pull c',
    ]);
    expect(actual.events).not.toStrictEqual(expected.events);
  });
});
