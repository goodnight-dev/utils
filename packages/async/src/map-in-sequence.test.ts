import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  ITEMS,
  SETTLED,
  SOURCE_ERROR,
  STEP_ERROR,
  throwingStep,
  traced,
} from './async.fixtures';
import { mapInSequence } from './map-in-sequence';

async function lengthOf(item: string): Promise<number> {
  await SETTLED;
  return item.length;
}

describe('mapInSequence', () => {
  describe.each([
    { isAsync: false, kind: 'a synchronous source' },
    { isAsync: true, kind: 'an async source' },
  ])('over $kind', ({ isAsync }) => {
    it('resolves to each step’s result, in order, with each item’s index', async () => {
      const { items, step } = traced(ITEMS, { isAsync });

      await expect(mapInSequence(items, step)).resolves.toStrictEqual([
        'a0',
        'b1',
        'c2',
      ]);
    });

    it('pulls each item only after the step before it settles', async () => {
      const { events, items, step } = traced(ITEMS, { isAsync });

      await mapInSequence(items, step);

      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'pull b',
        'start b',
        'end b',
        'pull c',
        'start c',
        'end c',
        'close',
      ]);
    });

    it('rejects with a rejecting step’s error, pulling no later item, and closes the source', async () => {
      const { events, items, step } = traced(ITEMS, {
        failingItem: 'b',
        isAsync,
      });

      await expect(mapInSequence(items, step)).rejects.toBe(STEP_ERROR);
      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'pull b',
        'start b',
        'close',
      ]);
    });

    it('rejects with the error of a step that throws before returning a promise', async () => {
      const { events, items } = traced(ITEMS, { isAsync });

      await expect(mapInSequence(items, throwingStep)).rejects.toBe(STEP_ERROR);
      expect(events).toStrictEqual(['pull a', 'close']);
    });

    it('rejects with the source’s own error', async () => {
      const { events, items, step } = traced(ITEMS, {
        isAsync,
        sourceFailsAt: 'b',
      });

      await expect(mapInSequence(items, step)).rejects.toBe(SOURCE_ERROR);
      expect(events).toStrictEqual(['pull a', 'start a', 'end a', 'close']);
    });

    it('resolves to an empty array and calls no step for an empty source', async () => {
      const { events, items, step } = traced([], { isAsync });

      await expect(mapInSequence(items, step)).resolves.toStrictEqual([]);
      expect(events).toStrictEqual(['close']);
    });
  });

  it('steps through any synchronous iterable', async () => {
    const { step } = traced([]);

    await expect(mapInSequence(new Set(ITEMS), step)).resolves.toStrictEqual([
      'a0',
      'b1',
      'c2',
    ]);
    await expect(mapInSequence('ab', step)).resolves.toStrictEqual([
      'a0',
      'b1',
    ]);
  });

  it('hands synchronous items to the step as they are, promises included', async () => {
    const promise = Promise.resolve('a');
    const results = mapInSequence([promise], async (item) => {
      await SETTLED;
      return item === promise;
    });

    await expect(results).resolves.toStrictEqual([true]);
  });

  it('sees items that the steps add to the source', async () => {
    const pending = ['a'];
    function* drain(): Generator<string, void, undefined> {
      let item = pending.pop();
      while (item !== undefined) {
        yield item;
        item = pending.pop();
      }
    }
    const pushMore = async (item: string): Promise<string> => {
      await SETTLED;
      if (item === 'a') {
        pending.push('c', 'b');
      }
      return item;
    };

    await expect(mapInSequence(drain(), pushMore)).resolves.toStrictEqual(
      ITEMS,
    );
  });

  it.each([
    // eslint-disable-next-line unicorn/no-null -- null is an input under test
    { name: 'null', value: null },
    { name: 'undefined', value: undefined },
    { name: 'a boolean', value: true },
    { name: 'a plain object', value: {} },
  ])(
    'rejects with a TypeError for $name, which is not iterable',
    async ({ value }) => {
      const { step } = traced([]);

      // @ts-expect-error: the value is outside the parameter's type on purpose
      const results = mapInSequence(value, step);

      await expect(results).rejects.toThrow(TypeError);
    },
  );

  it('infers the item type from each kind of iterable', async () => {
    const { items } = traced(ITEMS, { isAsync: true });

    expectTypeOf(mapInSequence<string, number>).returns.toEqualTypeOf<
      Promise<number[]>
    >();
    expectTypeOf(await mapInSequence(ITEMS, lengthOf)).toEqualTypeOf<
      number[]
    >();
    expectTypeOf(await mapInSequence(new Set(ITEMS), lengthOf)).toEqualTypeOf<
      number[]
    >();
    expectTypeOf(await mapInSequence('ab', lengthOf)).toEqualTypeOf<number[]>();
    expectTypeOf(await mapInSequence(items, lengthOf)).toEqualTypeOf<
      number[]
    >();
  });
});
