# Recipe: cutting a release

Releases are automated with
[Changesets](https://github.com/changesets/changesets) and published
to npm via **Trusted Publishing (OIDC)** with provenance — no stored
token. See
[ADR 0001](../adr/0001-versioning-and-commit-conventions.md) for the
rationale.

## The normal flow

1. **Every PR that changes a published package includes a changeset.**
   Run `pnpm changeset`, pick the affected package(s) and bump level
   (`patch` / `minor` / `major`), and write a one-line summary. Commit
   the generated `.changeset/*.md` file alongside your change. A
   package the umbrella re-exports, bumped by more than a patch, takes
   the umbrella with it, as far; `pnpm check` fails until it does
   ([CONTRIBUTING, "The umbrella's version"](../../CONTRIBUTING.md#the-umbrellas-version)).

2. **Merge your PR(s) to `main`.** The `Release` workflow sees the
   pending changesets and opens (or updates) a **"Version Packages"
   PR** that bumps each affected package's version, regenerates
   `CHANGELOG.md` files, and bumps the umbrella, at least by a patch,
   whenever a package it re-exports changed.

3. **Review and merge the "Version Packages" PR.** On merge, the
   workflow publishes each newly-versioned package to npm over OIDC,
   with provenance.

   The publish is done by
   [`scripts/release-publish.ts`](../../scripts/release-publish.ts)
   rather than `changeset publish` — `changeset publish` doesn't drive
   npm's OIDC handshake. The script packs each package with
   `pnpm pack` (which resolves the `workspace:` protocol) and runs
   `npm publish` on the tarball, which performs the OIDC auth and
   provenance. It then tags each published version (`name@version`)
   and opens a matching **GitHub Release** with notes taken from that
   package's `CHANGELOG.md`. See
   [ADR 0002](../adr/0002-oidc-trusted-publishing.md).

In the normal flow you never run `npm publish` by hand.

## One-time setup

### a. Let the workflow open the Version PR

The `Release` workflow opens the "Version Packages" PR with the
workflow token, which GitHub blocks by default. Enable it **once**
(both levels, org first):

- **Org:**
  `https://github.com/organizations/goodnight-dev/settings/actions` →
  _Workflow permissions_ → check **"Allow GitHub Actions to create and
  approve pull requests."**
- **Repo:** _Settings → Actions → General_ → the same checkbox — or
  `gh api --method PUT repos/goodnight-dev/utils/actions/permissions/workflow -F can_approve_pull_request_reviews=true -f default_workflow_permissions=read`.

### b. Bootstrap each new package onto npm

A package can't be "trusted" before it exists, so the **first**
publish of each new package is a one-time manual bootstrap:

```sh
npm login
pnpm --filter @goodnight-dev/<name> build
pnpm --filter @goodnight-dev/<name> publish --access public --otp <code>
```

- Build first. A package publishes only `dist`, so a bootstrap from an
  unbuilt checkout would ship a version with no code, which npm serves
  as `latest` until the first release replaces it.
- `<code>` is the one-time password from the authenticator app set up
  for the npm account's two-factor authentication, which a publish
  from the command line needs. It changes about every 30 seconds, so
  read it just before the command runs.
- Use `pnpm publish` (not `npm publish`) so the `workspace:` protocol
  in the umbrella's dependencies is resolved to real versions.
- This bootstrap has **no provenance** — provenance is generated only
  by the CI release workflow (`npm publish --provenance` over OIDC).
  That's expected; the bootstrap version just exists to create the
  package. (Do **not** put `provenance: true` in a package's
  `publishConfig`, or local publishes fail with "provider: null".)

### c. Configure the trusted publisher

On npmjs.com, open the package → **Settings → Trusted Publisher** and
add:

- Provider: **GitHub Actions**
- Repository: `goodnight-dev/utils`
- Workflow: `release.yml`

From then on, the `Release` workflow publishes that package over OIDC
— no token needed.

## Notes

- Packages version **independently**; a single changeset can target
  one package or several at different bump levels.
- The "Version Packages" PR is created by the workflow's
  `GITHUB_TOKEN`, so it does not itself re-trigger CI (a GitHub
  safeguard against recursive runs). Its contents are mechanical
  (version + changelog bumps) — review and merge.
- Want to see what a release _would_ include without cutting it? Run
  `pnpm changeset status`.
