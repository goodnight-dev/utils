# @goodnight-dev/async

Async utilities (ordered, one-at-a-time iteration) — part of the
@goodnight-dev utility suite.

Strict, modern, ESM-only TypeScript. Fully typed, tree-shakable, zero
runtime dependencies, and no Node built-ins: it runs wherever
`for await` does.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/async)](https://www.npmjs.com/package/@goodnight-dev/async)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/async
# or via npm
npm install @goodnight-dev/async
```

This package is not in the `@goodnight-dev/utils` umbrella yet: a new
package joins it in a minor release after its own 1.0.0. Until then,
depend on `@goodnight-dev/async` directly.

## Why

ESLint's `no-await-in-loop` is right to flag an `await` in a loop:
most of the time the steps could run together. Sometimes running them
one at a time is the point: migrations, rows that later rows refer to,
requests under a rate limit, work that shares one directory. These
functions say so at the call site, and they carry the one reasoned
`no-await-in-loop` override, so the code that calls them needs none.

## API

All three take the same two arguments:

- `items`: any iterable (an array, a `Set`, a string, a generator) or
  async iterable (an async generator, a stream). Items are pulled
  lazily, one after each step settles, so a queue that the steps add
  to is seen whole. Synchronous items reach the step as they are,
  promises included.
- `step(item, index)`: returns a promise. Each call starts only after
  the one before it has settled. If a step rejects or throws, no later
  item is pulled, the source is closed (its `return` method runs), and
  the error comes back to the caller.

### `forEachInSequence(items, step)`

Run `step` on each item, in order, for its effect. Resolves once every
step has settled; the steps' results are ignored, so a long or endless
async source runs in constant memory.

```ts
await forEachInSequence(migrations, async (migration) => {
  await database.execute(migration.sql);
});
```

### `mapInSequence(items, step)`

Run `step` on each item, in order, and resolve to the results, one per
item.

```ts
const sizes = await mapInSequence(paths, async (path) => {
  const { size } = await stat(path);
  return size;
});
```

### `inSequence(items, step)`

An async generator that yields each step's result as it settles, for a
`for await` loop. Nothing is pulled until the first result is asked
for, and leaving the loop early (`break`, `return`, or a throw) stops
the source: its `return` method runs and no further item is pulled.

```ts
const responses = inSequence(urls, async (url) => fetch(url));
for await (const response of responses) {
  if (!response.ok) break; // the remaining URLs are never fetched
}
```

## License

[MIT](./LICENSE) © Ian Goodnight
