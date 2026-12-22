---
'@goodnight-dev/predicate': minor
'@goodnight-dev/utils': minor
---

Add `isOneOf` and `isKeyOf`. `isOneOf` tests whether a value is one of
a list of allowed values, compared as `Array.prototype.includes`
compares them, and takes a value of any type with no cast. `isKeyOf`
tests whether a value is a string that names one of an object's own
properties, so an inherited name such as `'toString'` does not pass. A
`true` result narrows the value to the allowed values' type, or to the
object's keys as strings.
