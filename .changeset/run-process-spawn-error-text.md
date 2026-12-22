---
'@goodnight-dev/node': patch
---

`runProcess` reports a thrown value that is not an `Error` in
`spawnError` as `util.format`'s `%s` prints it, so an object reads as
its contents rather than `[object Object]`; a string is unchanged.
Node's `spawn` throws only an `Error`, so outcomes are unchanged in
practice. `runProcess` also awaits the promise it returns, which
changes nothing for a caller.
