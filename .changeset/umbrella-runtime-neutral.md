---
'@goodnight-dev/utils': minor
---

Remove `@goodnight-dev/node` from the umbrella. The `./node` subpath
is gone, and the main entry no longer re-exports `findUpSync`,
`fingerprintDirSync`, `preferCommandSync`, `runProcess`, `whichSync`,
or their types: install `@goodnight-dev/node` and import them from it.
The umbrella now re-exports only packages that run in any JavaScript
runtime, so all of it bundles for the browser, and it type-checks
without `@types/node`.
