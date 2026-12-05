---
'@goodnight-dev/predicate': minor
---

`isAsciiString` now accepts `unknown` and is a type guard. It returns `false`
for any non-string value, and a `true` result narrows the value to the newly
exported `AsciiString` type, a branded `string`. The brand keeps the `false`
branch sound: a string that fails the check is still a `string`, so the guard
does not remove `string` from the type.

Two edge cases when upgrading:

- `array.filter(isAsciiString)` now infers `AsciiString[]` instead of
  `string[]`. Reading from the result is unchanged, but pushing a plain string
  into it is a type error; annotate the variable as `string[]` if it will be
  mutated.
- JavaScript callers that passed a non-string previously got the result of
  testing its string form, so `null`, `undefined`, and `42` returned `true`.
  They now return `false`, and a symbol returns `false` instead of throwing.
