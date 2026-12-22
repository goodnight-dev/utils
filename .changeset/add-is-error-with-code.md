---
'@goodnight-dev/predicate': minor
'@goodnight-dev/utils': minor
---

Add `isErrorWithCode`, which tests whether a value is an error that
carries a string `code`, such as `'ENOENT'`, and, given a code,
whether it carries that one. An error is what `Error.isError` reports
one to be, so an error from another realm passes, though
`instanceof Error` misses it; where the runtime has no
`Error.isError`, the `Object.prototype.toString` tag decides. A `true`
result narrows the value to `Error & { readonly code: string }`.
