import { describe, expectTypeOf, it } from 'vitest';

import type { ReadonlyDeep } from './readonly-deep';
import type {
  ReadonlyDeepArrayBranch,
  ReadonlyDeepMapped,
  ReadonlyDeepUnguarded,
} from './readonly-deep.alternatives';
import type { Branded, Counter, Json, Order } from './types.fixtures';

// Each rejected form, held to what rules it out. A failure is pinned as it
// stands, so a TypeScript release that changes one shows up here; where a form
// agrees with the chosen one, the test says so.
describe('ReadonlyDeep alternatives', () => {
  describe('one mapped type', () => {
    it('agrees on plain data, tuples included', () => {
      expectTypeOf<ReadonlyDeepMapped<Omit<Order, 'tags'>>>().toEqualTypeOf<
        ReadonlyDeep<Omit<Order, 'tags'>>
      >();
      expectTypeOf<
        ReadonlyDeepMapped<[first: string, second?: number[]]>
      >().toEqualTypeOf<ReadonlyDeep<[first: string, second?: number[]]>>();
    });

    it('fails on a type that refers to itself through an array', () => {
      // @ts-expect-error: TS2589, the elements are mapped at once, without end
      expectTypeOf<ReadonlyDeepMapped<Json>>().toBeAny();
    });

    it('turns a branded string into an object, and a class into no constructor', () => {
      expectTypeOf<ReadonlyDeepMapped<Branded>>().not.toExtend<string>();
      expectTypeOf<ReadonlyDeepMapped<typeof Counter>>().not.toExtend<
        new () => Counter
      >();
    });

    it("keeps a Map's set and a Date's setTime, which the lint then misses", () => {
      // No directive: `type-declaration-immutability` rates this alias
      // read-only all the way down, though `setTime` still changes the date.
      type MappedStamp = ReadonlyDeepMapped<{ placed: Date }>;

      expectTypeOf<MappedStamp['placed']>().toHaveProperty('setTime');
      expectTypeOf<ReadonlyDeepMapped<Map<string, number>>>().toHaveProperty(
        'set',
      );
    });
  });

  describe('the array branch through infer', () => {
    it('turns a tuple into an array', () => {
      expectTypeOf<ReadonlyDeepArrayBranch<[string, number]>>().toEqualTypeOf<
        readonly (number | string)[]
      >();
    });

    it('agrees on plain data apart from tuples, and on a recursive type', () => {
      expectTypeOf<
        ReadonlyDeepArrayBranch<Omit<Order, 'tags' | 'total'>>
      >().toEqualTypeOf<ReadonlyDeep<Omit<Order, 'tags' | 'total'>>>();
      expectTypeOf<Json>().toExtend<ReadonlyDeepArrayBranch<Json>>();
    });

    it('turns a branded string into an object, and a class into no constructor', () => {
      expectTypeOf<ReadonlyDeepArrayBranch<Branded>>().not.toExtend<string>();
      expectTypeOf<ReadonlyDeepArrayBranch<typeof Counter>>().not.toExtend<
        new () => Counter
      >();
    });
  });

  describe('the chosen form without its check', () => {
    it('agrees on every case', () => {
      expectTypeOf<ReadonlyDeepUnguarded<Order>>().toEqualTypeOf<
        ReadonlyDeep<Order>
      >();
      expectTypeOf<
        ReadonlyDeepUnguarded<Map<Branded, Counter[]>>
      >().toEqualTypeOf<ReadonlyDeep<Map<Branded, Counter[]>>>();
      expectTypeOf<
        ReadonlyDeepUnguarded<{ at: Date; build: typeof Counter }>
      >().toEqualTypeOf<ReadonlyDeep<{ at: Date; build: typeof Counter }>>();
      expectTypeOf<Json>().toExtend<ReadonlyDeepUnguarded<Json>>();
    });
  });
});
