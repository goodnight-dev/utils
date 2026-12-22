import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  collect,
  ITEMS,
  SETTLED,
  SOURCE_ERROR,
  STEP_ERROR,
  throwingStep,
  traced,
} from './async.fixtures';
import { inSequence } from './in-sequence';

async function lengthOf(item: string): Promise<number> {
  await SETTLED;
  return item.length;
}

describe('inSequence', () => {
  describe.each([
    { isAsync: false, kind: 'a synchronous source' },
    { isAsync: true, kind: 'an async source' },
  ])('over $kind', ({ isAsync }) => {
    it('yields each step’s result, in order, with each item’s index', async () => {
      const { items, step } = traced(ITEMS, { isAsync });

      await expect(collect(inSequence(items, step))).resolves.toStrictEqual([
        'a0',
        'b1',
        'c2',
      ]);
    });

    it('pulls nothing until the first result is asked for', async () => {
      const { events, items, step } = traced(ITEMS, { isAsync });
      const results = inSequence(items, step);

      expect(events).toStrictEqual([]);
      await results.next();
      expect(events).toStrictEqual(['pull a', 'start a', 'end a']);
    });

    it('pulls each item only after the step before it settles and its result is taken', async () => {
      const { events, items, record, step } = traced(ITEMS, { isAsync });

      for await (const result of inSequence(items, step)) {
        record(`take ${result}`);
      }

      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'take a0',
        'pull b',
        'start b',
        'end b',
        'take b1',
        'pull c',
        'start c',
        'end c',
        'take c2',
        'close',
      ]);
    });

    it('closes the source when the loop is left early', async () => {
      const { events, items, record, step } = traced(ITEMS, { isAsync });

      for await (const result of inSequence(items, step)) {
        record(`take ${result}`);
        if (result === 'a0') {
          break;
        }
      }

      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'take a0',
        'close',
      ]);
    });

    it('closes the source when the loop throws', async () => {
      const { events, items, step } = traced(ITEMS, { isAsync });
      const loopError = new Error('loop failed');

      await expect(async () => {
        for await (const result of inSequence(items, step)) {
          if (result === 'b1') {
            throw loopError;
          }
        }
      }).rejects.toBe(loopError);
      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'pull b',
        'start b',
        'end b',
        'close',
      ]);
    });

    it('rejects with a rejecting step’s error, closes the source, and finishes', async () => {
      const { events, items, step } = traced(ITEMS, {
        failingItem: 'b',
        isAsync,
      });
      const results = inSequence(items, step);

      await expect(collect(results)).rejects.toBe(STEP_ERROR);
      expect(events).toStrictEqual([
        'pull a',
        'start a',
        'end a',
        'pull b',
        'start b',
        'close',
      ]);
      await expect(results.next()).resolves.toStrictEqual({
        done: true,
        value: undefined,
      });
    });

    it('rejects with the error of a step that throws before returning a promise', async () => {
      const { events, items } = traced(ITEMS, { isAsync });

      await expect(collect(inSequence(items, throwingStep))).rejects.toBe(
        STEP_ERROR,
      );
      expect(events).toStrictEqual(['pull a', 'close']);
    });

    it('rejects with the source’s own error', async () => {
      const { events, items, step } = traced(ITEMS, {
        isAsync,
        sourceFailsAt: 'b',
      });

      await expect(collect(inSequence(items, step))).rejects.toBe(SOURCE_ERROR);
      expect(events).toStrictEqual(['pull a', 'start a', 'end a', 'close']);
    });

    it('yields nothing and calls no step for an empty source', async () => {
      const { events, items, step } = traced([], { isAsync });

      await expect(collect(inSequence(items, step))).resolves.toStrictEqual([]);
      expect(events).toStrictEqual(['close']);
    });
  });

  it('steps through any synchronous iterable', async () => {
    const { step } = traced([]);
    const fromSet = inSequence(new Set(ITEMS), step);
    const fromString = inSequence('ab', step);

    await expect(collect(fromSet)).resolves.toStrictEqual(['a0', 'b1', 'c2']);
    await expect(collect(fromString)).resolves.toStrictEqual(['a0', 'b1']);
  });

  it('hands synchronous items to the step as they are, promises included', async () => {
    const promise = Promise.resolve('a');
    const results = inSequence([promise], async (item) => {
      await SETTLED;
      return item === promise;
    });

    await expect(collect(results)).resolves.toStrictEqual([true]);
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

    const results = inSequence(drain(), pushMore);

    await expect(collect(results)).resolves.toStrictEqual(ITEMS);
  });

  it.each([
    // eslint-disable-next-line unicorn/no-null -- null is an input under test
    { name: 'null', value: null },
    { name: 'undefined', value: undefined },
    { name: 'a boolean', value: true },
    { name: 'a plain object', value: {} },
  ])(
    'rejects the first next() with a TypeError for $name, which is not iterable',
    async ({ value }) => {
      const { step } = traced([]);

      // @ts-expect-error: the value is outside the parameter's type on purpose
      const results = inSequence(value, step);

      await expect(results.next()).rejects.toThrow(TypeError);
    },
  );

  it('infers the item type from each kind of iterable', () => {
    const { items } = traced(ITEMS, { isAsync: true });

    expectTypeOf(inSequence(ITEMS, lengthOf)).toEqualTypeOf<
      AsyncGenerator<number, void, undefined>
    >();
    expectTypeOf(inSequence(new Set(ITEMS), lengthOf)).toEqualTypeOf<
      AsyncGenerator<number, void, undefined>
    >();
    expectTypeOf(inSequence('ab', lengthOf)).toEqualTypeOf<
      AsyncGenerator<number, void, undefined>
    >();
    expectTypeOf(inSequence(items, lengthOf)).toEqualTypeOf<
      AsyncGenerator<number, void, undefined>
    >();
  });
});
