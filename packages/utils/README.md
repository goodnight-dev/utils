# @goodnight-dev/utils

The [`@goodnight-dev`](https://github.com/goodnight-dev/utils) utility
suite for any JavaScript runtime — import everything, or by subpath.

Strict, modern, ESM-only TypeScript. Fully typed and tree-shakable.

## Install

```sh
pnpm add @goodnight-dev/utils
```

## Usage

```ts
// the whole suite
import { capitalize } from '@goodnight-dev/utils';

// or by area, via subpath
import { capitalize } from '@goodnight-dev/utils/string';
```

Want the smallest possible dependency surface? Install the area
packages directly (e.g.
[`@goodnight-dev/string`](https://www.npmjs.com/package/@goodnight-dev/string))
— they're versioned independently and re-exported here.

## Subpaths

| Import                           | Re-exports                 |
| -------------------------------- | -------------------------- |
| `@goodnight-dev/utils`           | everything below           |
| `@goodnight-dev/utils/predicate` | `@goodnight-dev/predicate` |
| `@goodnight-dev/utils/string`    | `@goodnight-dev/string`    |

The umbrella re-exports only packages that run in any JavaScript
runtime, so all of it bundles for the browser as well as for Node. The
Node-platform utilities stand outside it: install
[`@goodnight-dev/node`](https://www.npmjs.com/package/@goodnight-dev/node)
for those. A new package joins the umbrella in a minor release after
its own 1.0.0.

## License

[MIT](./LICENSE) © Ian Goodnight
