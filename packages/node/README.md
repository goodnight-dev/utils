# @goodnight-dev/node

Node-platform utilities (filesystem, child processes, PATH) — part of
the @goodnight-dev utility suite.

Strict, modern, ESM-only TypeScript. Fully typed, tree-shakable, zero
runtime dependencies — only `node:` builtins.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/node)](https://www.npmjs.com/package/@goodnight-dev/node)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/node
# or via npm
npm install @goodnight-dev/node
```

The same utilities are available through the umbrella package, if
you'd rather depend on one thing:

```ts
import {} from '@goodnight-dev/utils/node';
import {} from '@goodnight-dev/utils';
```

## API

### `findUpSync(name, options?)`

Walk upward from a directory to the nearest ancestor that contains an
entry named `name` — or any of several names — and return its absolute
path, or `undefined` at the filesystem root. Synchronous.

```ts
findUpSync('package.json'); // => '/home/me/project/package.json' | undefined
findUpSync(['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock']);
findUpSync('.git', { type: 'dir' });
```

Options: `cwd` (default `process.cwd()`), `type`
(`'file' | 'dir' | 'any'`, default `'any'`), `stopAt` (inclusive upper
bound). The result is the matched entry; `dirname` it for the
directory that holds it (a repo root, say).

### `runProcess(command, args?, options?)`

Run a command to completion and resolve with
`{ code, stdout, stderr, timedOut, spawnError? }`. Spawns without a
shell, captures output as byte-exact `Buffer`s, and **never rejects**
— every failure mode is a field on the result.

```ts
const { code, stdout } = await runProcess('git', [
  'rev-parse',
  'HEAD',
]);
```

Options: `cwd`, `env` (merged onto `process.env`), `input` (piped to
stdin), `timeoutMs` (kills with `SIGKILL` and sets `timedOut`).

### `whichSync(command, options?)`

Resolve an executable on `PATH` the way the OS would; return its
absolute path, or `undefined`. Honors a path-separator short-circuit,
Windows `PATHEXT`, and the POSIX execute bit. Synchronous.

```ts
whichSync('git'); // => '/usr/bin/git' | undefined
```

Options: `path` (default `process.env.PATH`), `pathExt` (Windows),
`cwd`.

### `preferCommandSync(command, fallbacks?, options?)`

Return the first of `[command, ...fallbacks]` found on `PATH`, else
`command` unchanged — the canonical `python` → `python3` fallback.
Returns a name to spawn, not a path.

```ts
const python = preferCommandSync('python', ['python3']);
```

### `fingerprintDirSync(dir, options?)`

A stable, order-independent hash of a directory tree — by file
modification time (`mtime`, the default) or by contents (`content`).
`''` for a missing directory. Synchronous.

```ts
const cacheKey = fingerprintDirSync('src'); // mtime
const contentHash = fingerprintDirSync('dist', { key: 'content' });
```

Options: `key` (`'mtime' | 'content'`), `algorithm` (default
`'sha256'`).

## License

[MIT](./LICENSE) © Ian Goodnight
