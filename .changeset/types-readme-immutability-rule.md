---
'@goodnight-dev/types': patch
---

The README says that a lint rule such as eslint-plugin-functional's
`type-declaration-immutability`, with is-immutable-type 5.0.4, can
report an array of arrays and can miss a `Date` deeper in than a
property, in place of saying that it reports any type that holds a
`Date`. The built code is the same as in the previous release.
