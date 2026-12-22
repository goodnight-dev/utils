# Contributing

Thanks for your interest in `@goodnight-dev/utils`. This repository
doubles as a showcase of how to build a modern, strict, well-packaged
TypeScript utility suite — so _how_ the code is written matters as
much as _what_ it does. These principles are the point of the project.

## Principles

### 1. The safest, most performant implementation wins

Every function is implemented in the safest **and fastest** way we can
justify — where "fastest" means the quickest of the _correct_
alternatives we benchmarked, not an unmeasured boast. We explicitly do
**not** optimize for readability, cleverness, or
functional-programming aesthetics.

- **Correctness first, then speed.** "Safe" means correct across the
  entire input domain — Unicode, empty values, boundary cases — and
  free of footguns. We never trade correctness for a microbenchmark
  win. "Bomb-proof" beats "fast but wrong."
- **Avoid regular expressions** when a direct `charCodeAt` / `charAt`
  / `slice` approach is as correct and faster. Regex is a last resort,
  not a reflex.
- **Minimize allocations** and intermediate strings/arrays in hot
  paths.
- **Lean on built-ins** (`String.prototype.*`, `Array.prototype.*`,
  `Math.*`) when they are as fast — and hand-roll a loop when it is
  measurably faster.
- When two approaches are close — or whenever the notes claim one is
  faster — **measure it.** Check the alternatives in as runnable code,
  gate their correctness with a parity test, and benchmark them; see
  [ADR 0003](./docs/adr/0003-substantiating-performance-claims.md) and
  the
  [benchmarking recipe](./docs/recipes/benchmarking-a-function.md).
  Record the result, and the environment it was measured on, in the
  function's sibling doc (§3).

#### Breaking a lint rule

Every ESLint rule here is an error or it is off: `pnpm lint` runs with
`--max-warnings 0`, so a warning fails the run as an error does. A
rule may still be broken, on two conditions:

- **At one site.** Disable the rule for one line
  (`eslint-disable-next-line`) or one function (an `eslint-disable` /
  `eslint-enable` pair around it), never for a whole file, and never
  for the whole repository by turning it off in `eslint.config.js`.
- **With its reason.** Every directive ends with a description after
  `--`, and ESLint rejects one without, so the reason is reviewed with
  the code it excuses and stays beside it. Say why the rule does not
  fit this site, such as a test that needs the construct the rule
  bans, or a rejected alternative kept for comparison. Repeating the
  rule's name is not a reason.

Performance is a reason. A rule can, and should, give way to a faster
correct implementation, provided the speed is measured: the
description cites the benchmark that justifies the exception, the
function's `<name>.bench.ts`, whose results its notes record (§3). A
performance claim needs that evidence
([ADR 0003](./docs/adr/0003-substantiating-performance-claims.md)).

```ts
// eslint-disable-next-line <rule> -- <what following it costs here>; see <name>.bench.ts
```

The complexity cap is where this comes up most. A function with more
than 10 paths through it is split into helpers, unless the split
measures slower on a hot path: then the function stays whole, and its
notes record the split forms it was measured against, as `camelCase`
and `tokenize` do. A rejected alternative over the cap stays as it was
benchmarked, with the same kind of directive.

### 2. Zero third-party runtime dependencies

A published package must add **nothing** to a consumer's
`node_modules` except our own code.

- **Leaf packages** (`@goodnight-dev/string`, `@goodnight-dev/array`,
  …) declare **no** runtime `dependencies` at all.
- The **umbrella** `@goodnight-dev/utils` is the _only_ place runtime
  dependencies are permitted, and only on other `@goodnight-dev/*`
  packages. This is intentional: it re-exports them while they version
  independently.
- If a third-party runtime dependency ever becomes genuinely
  unavoidable in a leaf package, **bundle it into `dist`** with tsdown
  rather than declaring it, so consumers never receive a separate
  transitive install.
- `devDependencies` are unrestricted — they never ship to consumers.

### 3. Per-function academic docs

Every function and constant a package exports carries a sibling
Markdown file describing _how else it could be done_ and _why we chose
what we chose_, and `pnpm check` fails when one is missing
(`pnpm check:notes`):

```text
packages/string/src/capitalize.ts
packages/string/src/capitalize.md   ← sibling note
```

These are reference notes — and seeds for future blog posts — **not**
API docs. API docs are generated from the TSDoc comments on the
function itself. A good per-function note covers:

- the chosen implementation and its rationale,
- alternative implementations,
- their trade-offs (performance, correctness, readability), and
- benchmarks or gotchas worth remembering.

Sibling `.md` files live in `src/` and are **not published to npm** —
only `dist/` ships (see each package's `files` field). They exist for
the repository and its author.

### 4. Every export tree-shakes

A consumer who imports one utility must bundle only that utility —
never its siblings. Three habits keep that true:

- **One function per module**, re-exported from the barrel with a
  static `export { fn } from './fn'`. The unit a bundler keeps or
  drops is a single function.
- **`"sideEffects": false`** on every package, and no top-level side
  effects in any module. Watch for computed top-level values like
  `const TABLE = build()` — wrap them in `/* @__PURE__ */` or compute
  lazily.
- **Import siblings by file path, never through the barrel.** Inside a
  package write `import { isNumber } from './is-number'`, not
  `from './index'` or the package's own name. Routing internal reuse
  through the barrel couples your module to everything the barrel
  re-exports; a direct path keeps the module graph an acyclic set of
  leaves.

A note on what actually does the shaking, because it is easy to
over-credit `sideEffects: false`: tsdown bundles each leaf into a
single `dist/index.mjs`, so esbuild and Rollup drop an unused function
through ordinary statement-level dead-code elimination — independent
of the flag. `sideEffects: false` earns its keep for **webpack**
consumers (more conservative; it leans on the flag to prune across
modules) and for any future multi-module package shape. Keep it
everywhere; just know it is belt-and-suspenders for the current
single-file leaves, not the load-bearing wall.

What genuinely defeats shaking is **coupling** — one function calling
another, a shared mutable top-level value, or a side-effecting barrel
— because then the unused export can no longer be separated from the
used one. That guarantee is enforced by a regression fixture
([`packages/utils/src/tree-shaking.test.ts`](./packages/utils/src/tree-shaking.test.ts)):
it bundles a single import from each entry point and asserts the other
function's code is absent.

### 5. Numbers have names

A bare number in code is a fact the reader has to look up. ESLint's
`no-magic-numbers` rule runs on every file, tests included, so only
`-1`, `0`, `1`, and `0n` go unnamed.

- **Name it after the standard that defines it**, in constant case: a
  Unicode character name (`LATIN_SMALL_LETTER_A`), an RFC reason
  phrase (`TOO_MANY_REQUESTS`). In a test, name a sample value for
  what it stands in for (`ANY_NUMBER`).
- **Keep it with its domain.** A public constant ships in the package
  whose functions read it. Numbers that only implementations read go
  in a repo-only module that the benchmark hook knows by name: the
  package's `code-points.ts` for character codes, and the http
  package's `status-classes.ts` for the status classes' bounds.
- **Shape it by use:** a standalone value is a named `const` export; a
  set that consumers use as a set is a frozen object with a type of
  the same name.

The shapes, and the evidence that they cost nothing at runtime, are in
[ADR 0004](./docs/adr/0004-named-constants.md).

## Development

This is a [pnpm](https://pnpm.io) workspace; Node `>=24` (see
`.nvmrc`).

Every dependency's version range lives once, in the catalog in
`pnpm-workspace.yaml`, and each `package.json` refers to it with
`catalog:`. Under `catalogMode: strict`, `pnpm add` writes a new
dependency's range to the catalog and refuses a version outside the
range the catalog gives: a version changes in the catalog, for every
package at once. A package publishes with the range itself in place of
`catalog:`.

```sh
pnpm install        # install + link workspace packages
pnpm new            # scaffold a new function (plop); see "Adding a function"
pnpm build          # build every package (tsdown)
pnpm test           # run the test suite (vitest)
pnpm test:coverage  # the suite, held to the coverage thresholds
pnpm typecheck      # tsc --noEmit across packages
pnpm docs:check     # check the API docs (TypeDoc) without writing them
pnpm lint           # eslint: the code, JSON, Markdown, and package files
pnpm knip           # knip: unused code and dependencies, and import cycles
pnpm format         # prettier --check
pnpm check:exports  # publint (warnings fail) + are-the-types-wrong
pnpm check:notes    # every export has its notes file (§3)
pnpm check:packed   # each package's tarball holds exactly its packed-files.txt
pnpm check:umbrella # the umbrella's pending bump covers its packages'
pnpm check          # everything above, in order
```

Run `pnpm check` before opening a pull request.

Tests run in a random order, the files and the tests in each file, and
every spy, stubbed global, and stubbed environment variable is reset
before each test, so no test can lean on another. A run prints its
seed; `pnpm test --sequence.seed=<seed>` replays a failing order.

A test fails if it writes to the console, or if Node emits a process
warning while it runs, and the failure lists the output
(`vitest.setup.ts`).

`pnpm check` runs the suite with coverage, and fails when any file of
any package falls short of 100% of its lines, branches, functions, or
statements (`vitest.config.ts`). A path no input can reach is removed
rather than left uncovered. A path that only another platform or a
race reaches is tested with a stand-in, such as a copy of the module
loaded while `process.platform` reads `'win32'`.

`pnpm check` also checks the API docs without writing them, and fails
on any TypeDoc warning: an export without a doc comment, a broken
`{@link}`, or a relative link TypeDoc cannot follow.

Last, `pnpm check` packs each package without writing the tarball, and
fails when the tarball holds a file that the package's
`packed-files.txt` does not list, or lacks one that it lists. A change
to what a package publishes is then a change to that list, made in the
same commit.

CI's `workflows` job checks the GitHub Actions workflows and
Dependabot's config with two tools, and fails on anything either
reports: actionlint checks syntax, expressions, and the scripts in
`run` steps (through shellcheck), and zizmor looks for security
problems at its strictest persona, `auditor`. Neither is part of
`pnpm check`. To run them by hand from the repository root, with
Docker, uv, and the GitHub CLI installed:

```sh
docker run --rm -v "$PWD:/repo:ro" -w /repo rhysd/actionlint:1.7.12@sha256:b1934ee5f1c509618f2508e6eb47ee0d3520686341fec936f3b79331f9315667 -color
GH_TOKEN="$(gh auth token)" uvx zizmor@1.33.1 --persona auditor --strict-collection .
```

zizmor reads `.github/zizmor.yml` on its own. Without a token it runs
offline and skips its online audits, such as the one that checks each
action's pinned commit against the version in its comment; only a
warning at the top of its output says so. A zizmor finding that is
wrong for its line is ignored on that line, with the reason in the
same comment (`# zizmor: ignore[artipacked] <why>`), never in
`.github/zizmor.yml`, which would hide the reason from the line.

## Adding a function

Run `pnpm new` to scaffold the files below from templates; it also
adds the barrel re-export (step 3) for you. Everything it leaves to
you is marked with a `TODO` comment, and ESLint fails a `TODO`,
`FIXME`, or `XXX` comment unless it names the issue that tracks it, as
`TODO(#123)` does, so `pnpm check` stays red until the function is
fully wired up. The steps:

1. Create `src/<name>.ts` with a thorough TSDoc comment (summary,
   `@param`, `@returns`, `@example`), implemented per §1 — safest and
   most performant, no regex unless justified.
2. Add `src/<name>.test.ts` covering the edge cases (empty input,
   Unicode, boundaries).
3. Re-export it from the package's `src/index.ts`. This is the step
   that makes it importable, and the easiest to skip — `pnpm check`
   still passes without it.
4. Add it to the package's entry-point test (`src/index.test.ts`) so a
   forgotten re-export fails the build instead of shipping.
5. Add the function to the package's `README.md` API section
   (hand-maintained, so a new export is invisible to consumers until
   you do).
6. Write the notes, `src/<name>.md` (§3): `pnpm new` scaffolds the
   file, and `pnpm check` fails without it.
7. Run `pnpm check`, then add a changeset: `pnpm changeset`.

To start a whole new area package, run `pnpm new` and pick the
`package` generator: it scaffolds the leaf, adds it to the API docs,
and can roll straight into the first function. It leaves the umbrella
alone: a new package is published on its own, and joins the umbrella
in a minor release after its own 1.0.0, if it runs in any JavaScript
runtime.

For the full walkthrough — including adding a whole new package and
cutting a release — see the [recipes](./docs/recipes/):

- [Adding a function](./docs/recipes/adding-a-function.md)
- [Adding a package](./docs/recipes/adding-a-package.md)
- [Cutting a release](./docs/recipes/cutting-a-release.md)

## Commit conventions

Commit messages follow
[Conventional Commits](https://www.conventionalcommits.org/) and are
**enforced** by `commitlint` on the `commit-msg` git hook, and on
every commit of a pull request by CI's `commits` job, which the hook's
`--no-verify` and GitHub's web editor do not skip. The hooks are wired
up with [lefthook](https://lefthook.dev) and installed automatically
by the `prepare` script when you run `pnpm install`.

Every change starts from an issue:

1. Open the issue first, with the form for its kind (a bug, a feature,
   or a task).
2. Name the branch `<type>/<issue>-<slug>`, as in
   `feat/166-is-async-iterable`.
3. End every commit with a trailer that references the issue, spelled
   `refs: #<issue>` in lowercase, after a blank line. commitlint fails
   a commit without it. Merges, reverts, and fixups are exempt, and so
   are Dependabot's commits and the release workflow's
   `Version Packages` commit, each matched exactly; a `chore(deps)`
   commit that a person writes still needs the trailer.
4. Close the issue from the pull request's body (`Closes #<issue>`, or
   `Fixes #<issue>` for a bug), so it closes when the pull request
   merges and no single commit closes it early.

Format:

```text
<type>(<optional scope>): <description>
```

- **type** — `feat`, `fix`, `docs`, `refactor`, `perf`, `test`,
  `build`, `ci`, `chore`, `revert`, …
- **scope** (optional, encouraged) — the affected package or area:
  `string`, `utils`, `repo`, `ci`, `deps`.

```text
feat(string): add kebabCase
fix(array): handle empty input in chunk
docs(string): expand capitalize.md notes
chore(repo): bump dev dependencies
```

The header is at most 72 characters, the width git and GitHub show on
one line, and a blank line separates it from the body and the body
from the trailer:

```text
feat(predicate): add isAsyncIterable

Add a type guard that tests whether a value has a Symbol.asyncIterator
method.

refs: #166
```

A body line that starts with a word and a colon (`node: import`) reads
as the start of the trailers, so commitlint then asks for a blank line
before it. Rewrap such a line.

> **Conventional commits here are for history hygiene only — they do
> _not_ drive version numbers.** Version bumps are declared explicitly
> with Changesets (see below). Rationale:
> [docs/adr/0001-versioning-and-commit-conventions.md](./docs/adr/0001-versioning-and-commit-conventions.md).

The `pre-commit` hook also runs ESLint (`--fix`) and then Prettier on
the staged files, and the `pre-push` hook runs `pnpm check`.

## Versioning & releases

[Changesets](https://github.com/changesets/changesets) is the **single
source of truth** for version bumps. Packages are versioned
**independently** — `fixed` and `linked` are empty in
`.changeset/config.json`, so each package moves on its own.

Workflow:

1. Make your change and commit it with a conventional-commit message.
2. Run `pnpm changeset`, pick the affected package(s) and the bump
   level (patch / minor / major), and write a short summary. This
   writes a markdown file under `.changeset/`.
3. Commit that changeset alongside your change.

At release time, `pnpm version-packages` (`changeset version`)
consumes the accumulated changesets: it bumps each package
independently, regenerates per-package `CHANGELOG.md` files, and bumps
internal dependents. `pnpm release` then builds and runs
`scripts/release-publish.ts`, which publishes each new version
([ADR 0002](./docs/adr/0002-oidc-trusted-publishing.md)).

**Why not derive versions from the commit messages?** In a monorepo a
single commit message can't cleanly express "bump `string` minor and
`array` patch" — the message is global, but versioning is per-package.
Changesets lets the author state per-package intent explicitly. Full
rationale in the ADR linked above.

### The umbrella's version

`@goodnight-dev/utils` moves its version at least as far as every
package it re-exports, so a caret range on the umbrella never takes in
a change that the same range on the package would refuse. Changesets
does not do this alone: when a package the umbrella re-exports is
released, it bumps the umbrella by a patch, whatever the package's own
bump (`updateInternalDependencies: "patch"`). `utils` 0.5.4 shipped
`predicate` 0.7.0's breaking change that way, as a patch that a
`^0.5.3` range accepted.

So a changeset that bumps a re-exported package by more than a patch
bumps the umbrella too, as far. A bump counts for what a caret range
on the old version makes of it:

- From 1.0.0 on, a patch is a fix, a minor a feature, and a major a
  breaking change.
- Below 1.0.0, a patch may carry a fix or a feature, and a minor or a
  major is a breaking change.

The umbrella's bump has to count for at least as much as each of its
packages'. While both are below 1.0.0, a minor in `predicate` needs a
minor in `utils`. A package's move to 1.0.0 needs only a minor of an
umbrella still below it.

`pnpm check` holds every branch to this (`pnpm check:umbrella`,
`scripts/check-umbrella.ts`): it reads the pending changesets the way
`changeset version` will, and fails, naming the bump the umbrella
needs, when the umbrella's falls short. Pick both packages in one
`pnpm changeset`, each with its own bump.
