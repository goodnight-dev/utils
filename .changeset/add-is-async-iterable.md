---
'@goodnight-dev/predicate': minor
'@goodnight-dev/utils': minor
---

Add `isAsyncIterable`, a type guard that tests whether a value has a
`Symbol.asyncIterator` method, the method a `for await` loop looks for
first. Async generator objects pass; arrays, strings, and other
synchronous iterables, `null`, and `undefined` do not. A `true` result
narrows the value to `AsyncIterable<unknown>`, and a union of
iterables to its async member.
