/**
 * `T` read-only all the way down: every property, index signature, and element
 * of `T`, and of each object, array, tuple, `Map`, and `Set` inside it, is
 * read-only. A value of `T` itself is assignable to it, so data that a parser
 * types as mutable can be handed to code that declares it read-only.
 *
 * An object keeps its optional properties as they are declared, under
 * `exactOptionalPropertyTypes` too, and an index signature becomes a read-only
 * one. An array becomes a read-only array, and a tuple a read-only tuple that
 * keeps its labels and its optional and rest elements. A `Map` becomes a
 * `ReadonlyMap` of read-only keys and values, and a `Set` a `ReadonlySet` of
 * read-only items. A union is mapped member by member, so `null` and
 * `undefined` stay.
 *
 * Left as they are: primitives, branded ones included; functions and
 * constructors, which stay callable; and `Date` and `RegExp`, which change
 * through their own methods and have no read-only form. Any other class
 * instance is mapped like an object: its fields become read-only, but its
 * methods still run.
 *
 * A type that refers to itself through an array, such as a JSON value, maps.
 * One that refers to itself through a fixed-length tuple, such as
 * `type List = [number, List] | []`, is too deep for TypeScript to map, and it
 * reports error TS2589.
 *
 * @typeParam T - The type to make read-only.
 *
 * @example
 * ```ts
 * interface Order {
 *   id: string;
 *   note?: string;
 *   lines: { sku: string; quantity: number }[];
 *   total: [amount: number, currency: string];
 *   tags: Set<string>;
 *   placed: Date;
 * }
 *
 * type ReadonlyOrder = ReadonlyDeep<Order>;
 * // {
 * //   readonly id: string;
 * //   readonly note?: string;
 * //   readonly lines: readonly {
 * //     readonly sku: string;
 * //     readonly quantity: number;
 * //   }[];
 * //   readonly total: readonly [amount: number, currency: string];
 * //   readonly tags: ReadonlySet<string>;
 * //   readonly placed: Date;
 * // }
 *
 * function report(order: ReadonlyOrder): string {
 *   order.lines.push(line); // a type error: the lines are read-only
 *   return order.id;
 * }
 *
 * report(parsedOrder); // compiles: an `Order` is assignable
 * ```
 */
export type ReadonlyDeep<T> =
  // A branded primitive, such as `string & { readonly [brand]: true }`, is an
  // object to `T extends object`, so the primitives come first. A function or a
  // constructor mapped like an object would lose its call or `new` signature.
  T extends
    | ((...parameters: never) => unknown)
    | (abstract new (...parameters: never) => unknown)
    | bigint
    | boolean
    | Date
    | number
    | RegExp
    | string
    | symbol
    ? T
    : T extends readonly unknown[]
      ? // An array, not a tuple: every element has the type of any element.
        // Its element type, `ReadonlyDeep<T[number]>`, is a deferred reference,
        // so a type that recurs through an array, such as a JSON value, maps;
        // the mapped type below would map the elements at once and fail with
        // TS2589.
        T[number][] extends T
        ? readonly ReadonlyDeep<T[number]>[]
        : // A tuple: the homomorphic mapped type keeps its labels and its
          // optional and rest elements.
          { readonly [Key in keyof T]: ReadonlyDeep<T[Key]> }
      : // One check keeps the two `infer`s below off every other object; it
        // saves a fifth of the instantiations on the notes' corpus.
        T extends ReadonlyMap<unknown, unknown> | ReadonlySet<unknown>
        ? T extends ReadonlyMap<infer Key, infer Value>
          ? ReadonlyMap<ReadonlyDeep<Key>, ReadonlyDeep<Value>>
          : T extends ReadonlySet<infer Item>
            ? ReadonlySet<ReadonlyDeep<Item>>
            : // Unreachable: past the check, `T` is a map or a set.
              never
        : T extends object
          ? { readonly [Key in keyof T]: ReadonlyDeep<T[Key]> }
          : T;
