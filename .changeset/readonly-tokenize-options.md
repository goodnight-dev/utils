---
'@goodnight-dev/string': patch
---

Mark `TokenizeOptions.separator` as `readonly`. `tokenize` never mutated its
options; the type now says so. No runtime change.
