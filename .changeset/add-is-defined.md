---
'@goodnight-dev/predicate': minor
---

Add `isDefined`, a predicate that tests whether a value is neither `undefined`
nor `null`. Falsy values such as `0`, `''`, and `false` are defined, so they
pass. As a generic type guard, a `true` result narrows the value to
`NonNullable<T>`, so `array.filter(isDefined)` turns a `(T | undefined)[]` into
a `T[]`.
