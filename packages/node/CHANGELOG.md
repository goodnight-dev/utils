# @goodnight-dev/node

## 0.1.0

### Minor Changes

- 78b6982: Add `@goodnight-dev/node`, a package of Node-platform utilities built on `node:`
  builtins only: `findUpSync` (walk up to a marker file or lockfile), `runProcess`
  (spawn and capture output, resolving with an outcome rather than rejecting),
  `whichSync` and `preferCommandSync` (PATH resolution, with a `python` →
  `python3`-style fallback), and `fingerprintDirSync` (a stable, order-independent
  directory fingerprint for build cache keys). It is re-exported from the umbrella
  at `@goodnight-dev/utils/node`.
