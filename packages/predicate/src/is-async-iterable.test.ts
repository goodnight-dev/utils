import { assert, describe, expect, expectTypeOf, it } from 'vitest';

import { isAsyncIterable } from './is-async-iterable';
import { ANY_NUMBER } from './predicate.fixtures';

const ITEMS = ['a', 'b'];
const SETTLED: Promise<void> = Promise.resolve();

// What a sequence function sees: one of the two kinds of iterable, and a label
// that says which branch of the guard it took.
function kindOf(items: Readonly<AsyncIterable<string> | Iterable<string>>): {
  readonly kind: 'async' | 'sync';
} {
  if (isAsyncIterable(items)) {
    expectTypeOf(items).toEqualTypeOf<Readonly<AsyncIterable<string>>>();
    return { kind: 'async' };
  }
  expectTypeOf(items).toEqualTypeOf<Readonly<Iterable<string>>>();
  return { kind: 'sync' };
}

async function* yieldItems(): AsyncGenerator<string, void, unknown> {
  // An async source of the same items, as a stream or a paged API is.
  await SETTLED;
  yield* ITEMS;
}

describe('isAsyncIterable', () => {
  it('returns `true` for async iterable values', () => {
    expect(isAsyncIterable(yieldItems())).toBe(true);
    expect(
      isAsyncIterable({
        async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
          /* no-op */
        },
      }),
    ).toBe(true);
  });

  it('finds the method where `for await` does: on the prototype chain, and on a function', () => {
    const asyncIterable = {
      async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
        /* no-op */
      },
    };
    expect(isAsyncIterable(Object.create(asyncIterable))).toBe(true);
    expect(
      isAsyncIterable(Object.assign((): undefined => undefined, asyncIterable)),
    ).toBe(true);
  });

  it("reads a method on a primitive's prototype, as `for await` does", () => {
    // As a polyfill might, give every string an async iterator, then take it
    // away again.
    // eslint-disable-next-line no-extend-native -- the test adds the method to a built-in prototype, and removes it below
    Object.defineProperty(String.prototype, Symbol.asyncIterator, {
      configurable: true,
      value: yieldItems,
    });
    try {
      expect(isAsyncIterable('hello')).toBe(true);
    } finally {
      Reflect.deleteProperty(String.prototype, Symbol.asyncIterator);
    }
    expect(isAsyncIterable('hello')).toBe(false);
  });

  it('returns `false` for synchronous iterables', () => {
    expect(isAsyncIterable(ITEMS)).toBe(false);
    expect(isAsyncIterable('hello')).toBe(false);
    expect(isAsyncIterable(new Set(ITEMS))).toBe(false);
    expect(isAsyncIterable(new Map())).toBe(false);
  });

  it('returns `false` for other values', () => {
    const values: readonly unknown[] = [
      {},
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
      ANY_NUMBER,
      true,
      Symbol('id'),
    ];
    // Labeled by index: a symbol cannot be converted to a string implicitly.
    for (const [index, value] of values.entries()) {
      expect(isAsyncIterable(value), `value #${String(index)}`).toBe(false);
    }
  });

  it('returns `false` when `Symbol.asyncIterator` is not a function', () => {
    expect(isAsyncIterable({ [Symbol.asyncIterator]: ANY_NUMBER })).toBe(false);
    expect(isAsyncIterable({ [Symbol.asyncIterator]: undefined })).toBe(false);
  });

  it('narrows the value to AsyncIterable<unknown> when it returns true', async () => {
    const value: unknown = yieldItems();
    assert(isAsyncIterable(value));
    expectTypeOf(value).toEqualTypeOf<AsyncIterable<unknown>>();
    // Compiles only because `value` is narrowed: `for await` over an
    // `unknown` would be a type error.
    const items: unknown[] = [];
    // eslint-disable-next-line unicorn/prefer-array-from-async -- TypeScript 6.0 declares Array.fromAsync only in its esnext library, which this project does not load
    for await (const item of value) {
      items.push(item);
    }
    expect(items).toStrictEqual(ITEMS);
  });

  it('narrows a union of iterables to its async or its synchronous member', () => {
    expect(kindOf(yieldItems())).toStrictEqual({ kind: 'async' });
    expect(kindOf(ITEMS)).toStrictEqual({ kind: 'sync' });
  });
});
