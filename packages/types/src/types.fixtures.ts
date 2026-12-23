// The inputs the type tests share. Each is mutable, as a parser types its
// output: ReadonlyDeep is what makes it read-only. The lint holds every type
// declaration to `ReadonlyDeep`, so each mutable one carries a directive.

declare const brand: unique symbol;

/** A string with a brand, the shape of predicate's `AsciiString`. */
export type Branded = string & { readonly [brand]: true };

/**
 * A JSON value as a parser types it: a type that refers to itself through an
 * array and through an index signature.
 */
// eslint-disable-next-line functional/type-declaration-immutability -- a mutable input, for ReadonlyDeep to make read-only
export type Json =
  | boolean
  | Json[]
  // eslint-disable-next-line unicorn/no-null -- a test input: JSON's null
  | null
  | number
  | string
  | { [key: string]: Json };

/**
 * An order as a parser types it: nested objects and arrays, an optional
 * property, a labeled tuple, and a set.
 */
// eslint-disable-next-line functional/type-declaration-immutability -- a mutable input, for ReadonlyDeep to make read-only
export interface Order {
  /** The order's identifier. */
  id: string;
  /** What was ordered, line by line. */
  lines: { quantity: number; sku: string }[];
  /** A note from the customer, when there is one. */
  note?: string;
  /** Labels for the order. */
  tags: Set<string>;
  /** The amount and its currency. */
  total: [amount: number, currency: string];
}

/** A class whose method changes its own field. */
export class Counter {
  /** How many times {@link Counter.increment} has run. */
  public count = 0;

  /** Adds one to {@link Counter.count}. */
  public increment(): void {
    this.count += 1;
  }
}
