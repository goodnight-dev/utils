# @goodnight-dev/utils

A small, strict, modern TypeScript utility suite — the everyday
helpers you end up rewriting in every project, packaged the right way.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/utils)](https://www.npmjs.com/package/@goodnight-dev/utils)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

> **Status:** published on npm — the packaging, CI, docs, and release
> pipeline are in place; the utility surface is still small and
> growing. As much a showcase of npm packaging best practices as a
> utility library.

## Install

```sh
# the umbrella: every package that runs in any JavaScript runtime
pnpm add @goodnight-dev/utils

# or just the area you need (independently versioned)
pnpm add @goodnight-dev/string
```

## Three ways to import

```ts
// 1. Granular package — smallest dependency surface, versioned on its own.
import { capitalize } from '@goodnight-dev/string';

// 2. Umbrella subpath — one dependency, organized by area.
import { capitalize } from '@goodnight-dev/utils/string';

// 3. Whole suite — everything from one entry point.
import { capitalize } from '@goodnight-dev/utils';
```

All three are fully typed, ESM-only, and tree-shakable. The umbrella
carries only packages that run in any JavaScript runtime, so the
Node-platform utilities come from `@goodnight-dev/node` alone.

## Packages

| Package                    | Description                                                          |
| -------------------------- | -------------------------------------------------------------------- |
| `@goodnight-dev/utils`     | Umbrella package                                                     |
| `@goodnight-dev/async`     | Async steps run one at a time (not yet in the umbrella)              |
| `@goodnight-dev/http`      | HTTP status codes by name and by class (not yet in the umbrella)     |
| `@goodnight-dev/node`      | Filesystem, process, and PATH helpers for Node (not in the umbrella) |
| `@goodnight-dev/predicate` | Type and value predicates (`is*`)                                    |
| `@goodnight-dev/string`    | String utilities                                                     |
| `@goodnight-dev/types`     | Type utilities: a deep read-only type (not yet in the umbrella)      |

## Project goals

- 100% TypeScript with declaration files generated for consumers
- Modern ESM only
- Strictest practical linting + formatting (typescript-eslint
  `strictTypeChecked` + Prettier)
- Importable as a whole or by tree-shakable subpath / per-area package
- Independently versioned packages via Changesets
- Comprehensive generated API docs
- **Zero third-party runtime dependencies**
- Every function implemented the safest, most performant way

## Principles

This repo is opinionated about _how_ the code is written. See
[CONTRIBUTING.md](./CONTRIBUTING.md) for the full rationale; in short:

- **Performance over prettiness.** Functions are implemented in the
  safest and most performant way the platform allows — not for
  readability or functional style. Regex is avoided where a faster,
  equally-correct approach exists.
- **Zero third-party runtime dependencies.** Installing a package adds
  nothing to your `node_modules` but our own code.
- **Per-function notes.** Every function and constant carries a
  sibling `*.md` (repo-only, academic) explaining alternative
  implementations and why we chose ours — e.g.
  [`capitalize.md`](./packages/string/src/capitalize.md).

## Development

This is a [pnpm](https://pnpm.io) workspace. Requires Node `>=24`.

```sh
pnpm install        # install + link workspace packages
pnpm build          # build every package (tsdown)
pnpm test           # run the test suite (vitest)
pnpm test:coverage  # the suite, held to the coverage thresholds
pnpm typecheck      # tsc --noEmit across packages
pnpm lint           # eslint
pnpm knip           # knip: unused code and dependencies, and import cycles
pnpm format         # prettier --check
pnpm check          # everything: format, lint, knip, build, typecheck, docs, coverage, exports
pnpm docs:build     # generate the API docs site (TypeDoc)
pnpm docs:check     # check the API docs without writing them
```

## Documentation

- **[API reference](https://goodnight-dev.github.io/utils/)** —
  generated from TSDoc comments.
- **[`docs/`](./docs/README.md)** — recipes (adding a function, adding
  a package, cutting a release) and architecture decision records.

## License

[MIT](./LICENSE) © Ian Goodnight
