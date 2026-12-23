// The forms ReadonlyDeep was measured against, repo-only. Each is held to the
// cases that rule it out, or shown to agree at a higher cost, in
// readonly-deep.alternatives.test.ts; readonly-deep.md compares them.

/**
 * An array branch through `infer` before one mapped type for objects, with
 * functions left as they are.
 */
export type ReadonlyDeepArrayBranch<T> = T extends (
  ...parameters: never
) => unknown
  ? T
  : T extends readonly (infer Item)[]
    ? readonly ReadonlyDeepArrayBranch<Item>[]
    : T extends object
      ? { readonly [Key in keyof T]: ReadonlyDeepArrayBranch<T[Key]> }
      : T;

/**
 * One homomorphic mapped type for objects, arrays, and tuples, with functions
 * left as they are.
 */
export type ReadonlyDeepMapped<T> = T extends (...parameters: never) => unknown
  ? T
  : T extends object
    ? { readonly [Key in keyof T]: ReadonlyDeepMapped<T[Key]> }
    : T;

/**
 * The chosen form without the check in front of its `infer`s, so every object
 * is matched against `ReadonlyMap` and `ReadonlySet` to infer their contents.
 */
export type ReadonlyDeepUnguarded<T> = T extends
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
    ? T[number][] extends T
      ? readonly ReadonlyDeepUnguarded<T[number]>[]
      : { readonly [Key in keyof T]: ReadonlyDeepUnguarded<T[Key]> }
    : T extends ReadonlyMap<infer Key, infer Value>
      ? ReadonlyMap<ReadonlyDeepUnguarded<Key>, ReadonlyDeepUnguarded<Value>>
      : T extends ReadonlySet<infer Item>
        ? ReadonlySet<ReadonlyDeepUnguarded<Item>>
        : T extends object
          ? { readonly [Key in keyof T]: ReadonlyDeepUnguarded<T[Key]> }
          : T;
