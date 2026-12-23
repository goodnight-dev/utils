# @goodnight-dev/types

## 0.1.1

### Patch Changes

- a181427: The README says that a lint rule such as eslint-plugin-functional's
  `type-declaration-immutability`, with is-immutable-type 5.0.4, can
  report an array of arrays and can miss a `Date` deeper in than a
  property, in place of saying that it reports any type that holds a
  `Date`. The built code is the same as in the previous release.

## 0.1.0

### Minor Changes

- a11a691: Add `@goodnight-dev/types`, for TypeScript type utilities, with no
  runtime code. `ReadonlyDeep<T>` makes `T` read-only all the way down:
  every property, index signature, and element, at every depth. Optional
  properties stay as declared, a tuple stays a tuple with its labels and
  its optional and rest elements, a `Map` or a `Set` becomes a
  `ReadonlyMap` or a `ReadonlySet` of read-only contents, and a union is
  mapped member by member. Primitives, branded ones included, functions,
  constructors, `Date`, and `RegExp` are left as they are. A value of
  `T` is assignable to `ReadonlyDeep<T>`, and a type that refers to
  itself through an array, such as a JSON value, maps. The package stays
  out of the `@goodnight-dev/utils` umbrella until its own 1.0.0.
