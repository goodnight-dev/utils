# Recipe: adding a package

How to add a new area package (e.g. `@goodnight-dev/array`) and put it
on the docs site. Replace `array` with your area name throughout.

The repo's structure: each leaf package is standalone and
independently versioned. The umbrella `@goodnight-dev/utils`
re-exports the leaves that run in any JavaScript runtime, each once it
reaches 1.0.0, so consumers can import the whole suite or by subpath.
A new package is published on its own, and joins the umbrella later
(step 3).

## Scaffold with `pnpm new`

```sh
pnpm new            # pick "package", then answer the prompts
```

The `package` generator does the mechanical parts of steps 1, 2, and 4
below: it writes the leaf's files from `templates/package/`, its build
tools among them, adds the package to the TypeDoc entry points, and —
because a package is rarely useful empty — offers to roll straight
into [Adding a function](./adding-a-function.md) for the first
function. It leaves the umbrella alone (step 3). Then finish with:

```sh
pnpm install        # link the new workspace package
pnpm check          # format, lint, build, typecheck, docs, coverage, package exports, packed files
pnpm changeset      # select the new package
```

The numbered sections below are the manual reference for what the
generator produces — follow them by hand only when not using
`pnpm new`.

## 1. Scaffold the package

Create `packages/array/` with these files.

`packages/array/package.json`:

```json
{
  "name": "@goodnight-dev/array",
  "version": "0.0.0",
  "description": "Array utilities — part of the @goodnight-dev utility suite.",
  "keywords": [
    "utils",
    "array",
    "typescript",
    "esm",
    "tree-shakable"
  ],
  "license": "MIT",
  "author": "Ian Goodnight",
  "homepage": "https://github.com/goodnight-dev/utils/tree/main/packages/array#readme",
  "repository": {
    "type": "git",
    "url": "git+https://github.com/goodnight-dev/utils.git",
    "directory": "packages/array"
  },
  "bugs": { "url": "https://github.com/goodnight-dev/utils/issues" },
  "type": "module",
  "sideEffects": false,
  "exports": {
    ".": {
      "types": "./dist/index.d.mts",
      "import": "./dist/index.mjs"
    },
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "engines": { "node": ">=24" },
  "publishConfig": { "access": "public" },
  "scripts": { "build": "tsdown" }
}
```

`packages/array/tsconfig.json`:

```json
{
  "extends": "../../tsconfig.base.json",
  "include": ["src", "tsdown.config.ts"]
}
```

`packages/array/tsdown.config.ts`:

```ts
import type { UserConfig } from 'tsdown';

const config: UserConfig = {
  clean: true,
  dts: true,
  entry: ['src/index.ts'],
  format: 'esm',
};

export default config;
```

The annotated `const` (rather than `export default defineConfig(...)`)
is what `isolatedDeclarations` in `tsconfig.base.json` requires: every
export, a config file's default export included, must carry an
explicit type.

`packages/array/src/index.ts` — start empty, or with your first
export.

Also copy a `README.md` and `LICENSE` from an existing package (npm
always includes them in the tarball, even though `files` only lists
`dist`).

`packages/array/packed-files.txt` lists the files the package's
tarball holds, one per line. `pnpm check` packs the package without
writing the tarball, and fails when it holds a file the list does not
name or lacks one the list names, so any change to what the package
publishes is a change to this list:

```text
LICENSE
README.md
dist/index.d.mts
dist/index.mjs
package.json
```

## 2. Install the package's build tools

Each package owns its build tooling so its `build` script can resolve
it:

```sh
pnpm --filter @goodnight-dev/array add -D tsdown typescript
```

## 3. Join the umbrella, after 1.0.0

Skip this step for a new package. A package joins the umbrella in a
minor release of the umbrella after its own 1.0.0, so the umbrella's
1.0 promise never covers a package still at 0.x. It joins only if it
runs in any JavaScript runtime: one that imports Node builtins
(`node:`), such as `@goodnight-dev/node`, never does. Until then, its
README tells readers to depend on it directly, as the template writes
it.

To bring a package in, wire it in one pull request whose changeset
bumps `@goodnight-dev/utils` by a minor, so that
`import { ... } from '@goodnight-dev/utils/array'` and the whole-suite
barrel both work:

- Add the runtime dependency to `packages/utils/package.json`:

  ```json
  "dependencies": {
    "@goodnight-dev/array": "workspace:*"
  }
  ```

- Add the subpath to `packages/utils/package.json` `exports`:

  ```json
  "./array": { "types": "./dist/array.d.mts", "import": "./dist/array.mjs" }
  ```

- Add the entry to `packages/utils/tsdown.config.ts`:

  ```ts
  entry: ['src/index.ts', 'src/string.ts', 'src/array.ts'],
  ```

- Add the two files the entry builds, `dist/array.d.mts` and
  `dist/array.mjs`, to `packages/utils/packed-files.txt`.

- Create `packages/utils/src/array.ts`:

  ```ts
  export * from '@goodnight-dev/array';
  ```

- Add it to the barrel `packages/utils/src/index.ts`:

  ```ts
  export * from '@goodnight-dev/array';
  ```

- Add a row to the `## Subpaths` table in `packages/utils/README.md`,
  drop "(not yet in the umbrella)" from the package's row in the root
  `README.md`, and replace the package README's note about the
  umbrella with the umbrella's two import forms.

## 4. Add it to the API docs

Add the package to `entryPoints` in the root `typedoc.json`:

```json
"entryPoints": ["packages/string", "packages/array"]
```

And create `packages/array/typedoc.json`:

```json
{
  "$schema": "https://typedoc.org/schema.json",
  "entryPoints": ["src/index.ts"]
}
```

Finally, add a row for the package to the `## Packages` table in the
root `README.md`, noting "(not yet in the umbrella)" as `async`'s row
does, or "(not in the umbrella)" for a package tied to one runtime, as
`node`'s does. (The `pnpm new` generator does not touch it — like the
per-package README API sections, it is prose the author maintains.)

## 5. Add a first function

Follow [Adding a function](./adding-a-function.md).

## 6. Install, verify, release

```sh
pnpm install      # links the new workspace package
pnpm check        # format, lint, build, typecheck, docs, coverage, package exports
pnpm changeset    # select the new package
```

Like every package, a new one is held to full coverage: `pnpm check`
fails on any line, branch, function, or statement of its files that no
test runs.

Then commit (`feat(array): add the array package`) and open a PR.

## 7. First publish to npm (one-time)

A brand-new package needs two one-time steps on npm that existing
packages already have — CI's OIDC publish **cannot create a package
that does not exist yet**, so the first release will not work until
these are done:

1. **Bootstrap publish** to create the package on npm: build it
   (`pnpm --filter @goodnight-dev/array build`), then publish it with
   the one-time password from the npm account's authenticator app,
   read just before the command runs, since it changes about every 30
   seconds
   (`pnpm --filter @goodnight-dev/array publish --access public --otp <code>`).
2. **Configure its Trusted Publisher** on npmjs.com so the `Release`
   workflow can publish it over OIDC afterwards.

Both are covered in detail in
[Cutting a release → One-time setup](./cutting-a-release.md#one-time-setup)
(§b and §c). After that, the package releases automatically through
the normal Changesets flow like every other package.
