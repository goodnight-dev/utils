---
'@goodnight-dev/string': minor
---

Add `tokenize`, which splits a string into an array of non-empty tokens. By
default it splits on runs of Unicode whitespace, dropping the empty tokens that
leading, trailing, and repeated whitespace would produce, so an empty or
whitespace-only string yields `[]`. An optional `separator` splits on a literal
string instead — matched literally, never compiled as a regular expression, so
there is no caller-supplied-regex surface — with empty tokens still dropped; a
`''` separator splits into code points without breaking a surrogate pair.
