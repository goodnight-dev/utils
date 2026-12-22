---
'@goodnight-dev/predicate': minor
'@goodnight-dev/utils': minor
---

Add `isArrayOf` and `isRecordOf`, type guards for an array whose every
element, and a record whose every value, passes a type guard of the
caller's. `isArrayOf` checks every index, holes included, so a sparse
array fails where a check built on `every` would pass it. `isRecordOf`
builds on `isRecord`, so a `Map`, a `Date`, or an object with any
other prototype fails whatever it holds. A `true` result narrows the
value to a read-only array or record of the guard's type.
