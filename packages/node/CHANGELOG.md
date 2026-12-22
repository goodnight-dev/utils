# @goodnight-dev/node

## 0.2.3

### Patch Changes

- 40f454b: The doc comments that the built modules and their declarations carry
  name each generic function's type parameters and what `inSequence`
  yields, and give the internal helpers their parameters, results, and
  examples; a sentence in `kebabCase`'s and one in `runProcess`'s now
  start with a capital. The code is the same as in the previous release.

## 0.2.2

### Patch Changes

- 49eea14: `runProcess` reports a thrown value that is not an `Error` in
  `spawnError` as `util.format`'s `%s` prints it, so an object reads as
  its contents rather than `[object Object]`; a string is unchanged.
  Node's `spawn` throws only an `Error`, so outcomes are unchanged in
  practice. `runProcess` also awaits the promise it returns, which
  changes nothing for a caller.

## 0.2.1

### Patch Changes

- 98ffe77: The README names `fingerprintDirSync`'s first parameter `directory`,
  as the source and the declarations do, in place of `dir`. The built
  code is the same as in the previous release.

## 0.2.0

### Minor Changes

- 40c3b87: Require Node 24 or later: `engines.node` is now `>=24`, and CI no
  longer tests Node 22, which reaches end of life on 2027-04-30. The
  built code is the same as in the previous release.

## 0.1.2

### Patch Changes

- a98deff: The README no longer points to `@goodnight-dev/utils`, which stops
  re-exporting this package in `utils` 0.6.0: depend on
  `@goodnight-dev/node` directly.

## 0.1.1

### Patch Changes

- 6150bd9: Fix a race in `fingerprintDirSync`'s content mode. It classified each
  entry with `lstat` and then read it again by path, so a writer that
  replaced a file in between could make the read follow a symlink out of
  the tree, or block on a FIFO. A file is now read through a descriptor
  opened without following a symlink or waiting on a FIFO, and only if
  it is still the regular file the walk classified. An entry replaced or
  removed between the walk classifying it and reading it is now skipped,
  as one removed before the walk reached it already was, where the call
  used to read the replacement or throw (`ENOENT`, `EINVAL`).
  Fingerprints of a tree that does not change during the walk are
  unchanged. A directory replaced by a symlink mid-walk can still lead
  the walk out of the tree, as the function's documentation now says:
  Node has no way to walk a tree by descriptor.

## 0.1.0

### Minor Changes

- 78b6982: Add `@goodnight-dev/node`, a package of Node-platform utilities built on `node:`
  builtins only: `findUpSync` (walk up to a marker file or lockfile), `runProcess`
  (spawn and capture output, resolving with an outcome rather than rejecting),
  `whichSync` and `preferCommandSync` (PATH resolution, with a `python` →
  `python3`-style fallback), and `fingerprintDirSync` (a stable, order-independent
  directory fingerprint for build cache keys). It is re-exported from the umbrella
  at `@goodnight-dev/utils/node`.
