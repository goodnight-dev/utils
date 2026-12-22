---
'@goodnight-dev/string': patch
---

`snakeCase` and `kebabCase` pass their word-start test one options
object in place of five arguments, and `camelCase` gives one of its
variables a name of its own. The built code changes; results and speed
do not.
