import { describe, expectTypeOf, it } from 'vitest';

import type { ReadonlyDeep } from './readonly-deep';
import type { Branded, Counter, Json, Order } from './types.fixtures';

// The aliases in these tests are a lint fixture too. eslint.config.js holds
// every type declaration to `ReadonlyDeep` with eslint-plugin-functional's
// `type-declaration-immutability`, as a consumer's lint may, so `pnpm lint`
// rates each of them. The one that holds a `Date` is reported, and its
// directive pins that: unused-directive reporting fails the lint the day the
// rule stops reporting it.
describe('ReadonlyDeep', () => {
  type ReadonlyOrder = ReadonlyDeep<Order>;

  it('makes every property read-only, an optional one as declared', () => {
    expectTypeOf<ReadonlyOrder>().toEqualTypeOf<{
      readonly id: string;
      readonly lines: readonly {
        readonly quantity: number;
        readonly sku: string;
      }[];
      readonly note?: string;
      readonly tags: ReadonlySet<string>;
      readonly total: readonly [amount: number, currency: string];
    }>();
    expectTypeOf<
      ReadonlyDeep<{ maybe?: string | undefined; nested: { list: number[] } }>
    >().toEqualTypeOf<{
      readonly maybe?: string | undefined;
      readonly nested: { readonly list: readonly number[] };
    }>();
  });

  it('makes an array read-only at every depth', () => {
    expectTypeOf<ReadonlyDeep<string[]>>().toEqualTypeOf<readonly string[]>();
    expectTypeOf<ReadonlyDeep<number[][]>>().toEqualTypeOf<
      readonly (readonly number[])[]
    >();
    expectTypeOf<ReadonlyDeep<string[]>>().not.toHaveProperty('push');
  });

  it('keeps a tuple a tuple, with its labels and its optional and rest elements', () => {
    expectTypeOf<ReadonlyDeep<[string, number[]]>>().toEqualTypeOf<
      readonly [string, readonly number[]]
    >();
    expectTypeOf<
      ReadonlyDeep<[first: string, second?: number]>
    >().toEqualTypeOf<readonly [first: string, second?: number]>();
    expectTypeOf<ReadonlyDeep<[string, ...boolean[]]>>().toEqualTypeOf<
      readonly [string, ...boolean[]]
    >();
    expectTypeOf<ReadonlyDeep<[...string[], number]>>().toEqualTypeOf<
      readonly [...string[], number]
    >();
    expectTypeOf<ReadonlyDeep<[]>>().toEqualTypeOf<readonly []>();
  });

  it('makes an index signature read-only', () => {
    expectTypeOf<ReadonlyDeep<Record<string, number[]>>>().toEqualTypeOf<
      Readonly<Record<string, readonly number[]>>
    >();
  });

  /* eslint-disable unicorn/no-null -- a test input: a union with null */
  it('maps a union member by member', () => {
    expectTypeOf<
      ReadonlyDeep<null | number[] | undefined | { ids: number[] }>
    >().toEqualTypeOf<
      null | readonly number[] | undefined | { readonly ids: readonly number[] }
    >();
  });
  /* eslint-enable unicorn/no-null -- the test with null ends here */

  it('turns a Map and a Set into their read-only forms', () => {
    type ReadonlyOrders = ReadonlyDeep<Map<string, Order[]>>;

    expectTypeOf<ReadonlyOrders>().toEqualTypeOf<
      ReadonlyMap<string, readonly ReadonlyOrder[]>
    >();
    expectTypeOf<ReadonlyDeep<Set<number[]>>>().toEqualTypeOf<
      ReadonlySet<readonly number[]>
    >();
    expectTypeOf<
      ReadonlyDeep<ReadonlyMap<{ id: number }, string[]>>
    >().toEqualTypeOf<
      ReadonlyMap<{ readonly id: number }, readonly string[]>
    >();
    expectTypeOf<ReadonlyDeep<Map<string, number>>>().not.toHaveProperty('set');
    expectTypeOf<ReadonlyDeep<Set<number>>>().not.toHaveProperty('add');
  });

  it('leaves a function and a constructor callable', () => {
    expectTypeOf<ReadonlyDeep<(value: string) => number>>().toEqualTypeOf<
      (value: string) => number
    >();
    expectTypeOf<ReadonlyDeep<<Value>(value: Value) => Value>>().toEqualTypeOf<
      <Value>(value: Value) => Value
    >();
    expectTypeOf<ReadonlyDeep<typeof Counter>>().toEqualTypeOf<
      typeof Counter
    >();
    expectTypeOf<
      ReadonlyDeep<{ run: (value: string) => void }>
    >().toEqualTypeOf<{ readonly run: (value: string) => void }>();
  });

  it('leaves a primitive as it is, a branded one included', () => {
    expectTypeOf<ReadonlyDeep<string>>().toEqualTypeOf<string>();
    expectTypeOf<ReadonlyDeep<0n | 'a' | true>>().toEqualTypeOf<
      0n | 'a' | true
    >();
    expectTypeOf<ReadonlyDeep<Branded>>().toEqualTypeOf<Branded>();
    expectTypeOf<ReadonlyDeep<{ names: Branded[] }>>().toEqualTypeOf<{
      readonly names: readonly Branded[];
    }>();
  });

  it('leaves a Date and a RegExp as they are', () => {
    // eslint-disable-next-line functional/type-declaration-immutability -- a Date is left as it is, so the rule reports a type that holds one
    type ReadonlyStamp = ReadonlyDeep<{ placed: Date }>;

    expectTypeOf<ReadonlyStamp>().toEqualTypeOf<{ readonly placed: Date }>();
    expectTypeOf<ReadonlyDeep<RegExp>>().toEqualTypeOf<RegExp>();
  });

  it('maps another class instance like an object, keeping its methods', () => {
    expectTypeOf<ReadonlyDeep<Counter>>().toEqualTypeOf<{
      readonly count: number;
      readonly increment: () => void;
    }>();
  });

  it('maps a type that refers to itself through an array', () => {
    type ReadonlyJson = ReadonlyDeep<Json>;

    expectTypeOf<Json>().toExtend<ReadonlyJson>();
    expectTypeOf<Extract<ReadonlyJson, readonly unknown[]>>().toEqualTypeOf<
      readonly ReadonlyJson[]
    >();
    expectTypeOf<
      Extract<ReadonlyJson, readonly unknown[]>
    >().not.toHaveProperty('push');
  });

  it('takes a value of the mutable type, and is not one', () => {
    expectTypeOf<Order>().toExtend<ReadonlyOrder>();
    expectTypeOf<ReadonlyOrder>().not.toExtend<Order>();
  });

  it('maps a read-only type to itself', () => {
    expectTypeOf<ReadonlyDeep<ReadonlyOrder>>().toEqualTypeOf<ReadonlyOrder>();
    expectTypeOf<ReadonlyDeep<readonly string[]>>().toEqualTypeOf<
      readonly string[]
    >();
  });

  it('leaves unknown and never as they are', () => {
    expectTypeOf<ReadonlyDeep<unknown>>().toBeUnknown();
    expectTypeOf<ReadonlyDeep<never>>().toBeNever();
  });
});
