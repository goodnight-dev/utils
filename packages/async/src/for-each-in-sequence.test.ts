import { describe, expect, expectTypeOf, it } from 'vitest';

import {
  ITEMS,
  label,
  SETTLED,
  SOURCE_ERROR,
  STEP_ERROR,
  throwingStep,
  traced,
} from './async.fixtures';
import { forEachInSequence } from './for-each-in-sequence';

async function lengthOf(item: string): Promise<number> {
  await SETTLED;
  return item.length;
}

describe('forEachInSequence', () => {
  describe.each([
    { isAsync: false, kind: 'a synchronous source' },
    { isAsync: true, kind: 'an async source' },
  ])('over $kind', ({ isAsync }) => {
    it('calls the step on each item, in order, with its index', async () => {
      const { items } = traced(ITEMS, { isAsync });
      const labels: string[] = [];

      await forEachInSequence(items, async (item, index) => {
        await SETTLED;
        labels.push(label(item, index));
      });

      expect(labels).toStrictEqual(['a0', 'b1', 'c2']);
    });

    it('resolves to undefined, discarding the steps’ results', async () => {
      const { items, step } = traced(ITEMS, { isAsync });

      await expect(forEachInSequence(items, step)).resolves.toBeUndefined();
    });

    it('pulls each item only after the step before it settles', async () => {
      const { events, items, step } = traced(ITEMS, { isAsync });

      await forEachInSequence(items, step);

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

      await expect(forEachInSequence(items, step)).rejects.toBe(STEP_ERROR);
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

      await expect(forEachInSequence(items, throwingStep)).rejects.toBe(
        STEP_ERROR,
      );
      expect(events).toStrictEqual(['pull a', 'close']);
    });

    it('rejects with the source’s own error', async () => {
      const { events, items, step } = traced(ITEMS, {
        isAsync,
        sourceFailsAt: 'b',
      });

      await expect(forEachInSequence(items, step)).rejects.toBe(SOURCE_ERROR);
      expect(events).toStrictEqual(['pull a', 'start a', 'end a', 'close']);
    });

    it('calls no step for an empty source', async () => {
      const { events, items, step } = traced([], { isAsync });

      await forEachInSequence(items, step);

      expect(events).toStrictEqual(['close']);
    });
  });

  it('steps through any synchronous iterable', async () => {
    const labels: string[] = [];
    const record = async (item: string, index: number): Promise<void> => {
      await SETTLED;
      labels.push(label(item, index));
    };

    await forEachInSequence(new Set(ITEMS), record);
    await forEachInSequence('ab', record);

    expect(labels).toStrictEqual(['a0', 'b1', 'c2', 'a0', 'b1']);
  });

  it('hands synchronous items to the step as they are, promises included', async () => {
    const promise = Promise.resolve('a');
    const seen: unknown[] = [];

    await forEachInSequence([promise], async (item) => {
      await SETTLED;
      seen.push(item);
    });

    expect(seen).toHaveLength(1);
    expect(seen[0]).toBe(promise);
  });

  it('sees items that the steps add to the source', async () => {
    const pending = ['a'];
    const seen: string[] = [];
    function* drain(): Generator<string, void, undefined> {
      let item = pending.pop();
      while (item !== undefined) {
        yield item;
        item = pending.pop();
      }
    }

    await forEachInSequence(drain(), async (item) => {
      await SETTLED;
      seen.push(item);
      if (item === 'a') {
        pending.push('c', 'b');
      }
    });

    expect(seen).toStrictEqual(ITEMS);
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
      const done = forEachInSequence(value, step);

      await expect(done).rejects.toThrow(TypeError);
    },
  );

  it('accepts a step whose promise resolves to anything, and resolves to void', async () => {
    const { items } = traced(ITEMS, { isAsync: true });

    // Each call compiles only because a step resolving to a number is accepted.
    await forEachInSequence(ITEMS, lengthOf);
    await forEachInSequence(new Set(ITEMS), lengthOf);
    await forEachInSequence('ab', lengthOf);
    await forEachInSequence(items, lengthOf);

    expectTypeOf(forEachInSequence<string>)
      .parameter(1)
      .toEqualTypeOf<(item: string, index: number) => Promise<unknown>>();
    expectTypeOf(forEachInSequence<string>).returns.toEqualTypeOf<
      Promise<void>
    >();
  });
});
