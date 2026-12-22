// Publishes each public workspace package whose version is not yet on npm.
//
// Why this exists instead of `changeset publish`:
//   As of mid-2026, `changeset publish` does not drive npm's OIDC trusted-
//   publishing handshake — it returns ENEEDAUTH even on npm >= 11.5.1 with a
//   trusted publisher configured. To publish over OIDC (no stored token) we do
//   it ourselves: `pnpm pack` resolves the `workspace:` protocol in a package's
//   dependencies, and `npm publish <tarball>` performs the OIDC auth +
//   provenance attestation.
//
// Packages publish in dependency order (a dependency before its dependents), and
// each newly published version gets a `name@version` git tag and a matching
// GitHub Release whose notes come from the package's changelog.
//
// See docs/adr/0002-oidc-trusted-publishing.md.

import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** The fields of a package's manifest this script reads. */
interface PackageManifest {
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly name: string;
  readonly private?: boolean;
  readonly version: string;
}

/** A public workspace package, as this script publishes it. */
interface WorkspacePackage {
  /** The packages of the scope it depends on. */
  readonly deps: readonly string[];
  /** Its directory under `packages/`. */
  readonly directory: string;
  /** Its name. */
  readonly name: string;
  /** The version its manifest gives. */
  readonly version: string;
}

const PACKAGES_DIR = 'packages';
const SCOPE = '@goodnight-dev/';

const run = (
  command: string,
  commandArguments: readonly string[],
  options: Readonly<{ stdio?: 'inherit' }> = {},
): string =>
  execFileSync(command, commandArguments, { encoding: 'utf8', ...options });

const isStringRecord = (
  value: unknown,
): value is Readonly<Record<string, string>> =>
  typeof value === 'object' &&
  value !== null &&
  !Array.isArray(value) &&
  Object.values(value).every((entry: unknown) => typeof entry === 'string');

const isPackageManifest = (value: unknown): value is PackageManifest =>
  typeof value === 'object' &&
  value !== null &&
  'name' in value &&
  typeof value.name === 'string' &&
  'version' in value &&
  typeof value.version === 'string' &&
  (!('private' in value) || typeof value.private === 'boolean') &&
  (!('dependencies' in value) || isStringRecord(value.dependencies));

const readManifest = (directory: string): PackageManifest => {
  const manifestPath = path.join(PACKAGES_DIR, directory, 'package.json');
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!isPackageManifest(manifest)) {
    throw new TypeError(
      `${manifestPath} is not a package manifest with a name and a version.`,
    );
  }
  return manifest;
};

// Pull the changelog section for a version (everything under `## <version>` up
// to the next `## ` heading), to use as GitHub Release notes.
const changelogNotes = (directory: string, version: string): string => {
  const changelogPath = path.join(PACKAGES_DIR, directory, 'CHANGELOG.md');
  if (!existsSync(changelogPath)) {
    return '';
  }
  const lines = readFileSync(changelogPath, 'utf8').split('\n');
  const start = lines.findIndex((line) => line.trim() === `## ${version}`);
  if (start === -1) {
    return '';
  }
  let end = lines.length;
  for (let index = start + 1; index < lines.length; index++) {
    if (lines[index]?.startsWith('## ') ?? false) {
      end = index;
      break;
    }
  }
  return lines
    .slice(start + 1, end)
    .join('\n')
    .trim();
};

// Collect non-private workspace packages and their internal (@scope) deps.
const packages = new Map<string, WorkspacePackage>();
for (const directory of readdirSync(PACKAGES_DIR)) {
  if (!existsSync(path.join(PACKAGES_DIR, directory, 'package.json'))) {
    continue;
  }
  const manifest = readManifest(directory);
  if (manifest.private ?? false) {
    continue;
  }
  packages.set(manifest.name, {
    deps: Object.keys(manifest.dependencies ?? {}).filter((dependency) =>
      dependency.startsWith(SCOPE),
    ),
    directory,
    name: manifest.name,
    version: manifest.version,
  });
}

// Topological order: a package is published before anything that depends on it.
const ordered: WorkspacePackage[] = [];
const resolved = new Set<string>();
const visit = (
  workspacePackage: WorkspacePackage,
  stack: ReadonlySet<string> = new Set(),
): void => {
  const { deps, name } = workspacePackage;
  if (resolved.has(name)) {
    return;
  }
  if (stack.has(name)) {
    throw new Error(`Dependency cycle involving ${name}`);
  }
  for (const dependency of deps) {
    const dependencyPackage = packages.get(dependency);
    if (dependencyPackage !== undefined) {
      visit(dependencyPackage, new Set([...stack, name]));
    }
  }
  resolved.add(name);
  ordered.push(workspacePackage);
};
for (const workspacePackage of packages.values()) {
  visit(workspacePackage);
}

const isPublished = (name: string, version: string): boolean => {
  try {
    run('npm', ['view', `${name}@${version}`, 'version']);
    return true;
  } catch {
    return false;
  }
};

const temporaryDirectory = mkdtempSync(path.join(tmpdir(), 'release-'));
const published: WorkspacePackage[] = [];

for (const workspacePackage of ordered) {
  const { name, version } = workspacePackage;
  if (isPublished(name, version)) {
    console.log(`${name}@${version} already on npm — skipping`);
    continue;
  }

  console.log(`packing ${name}@${version}`);
  const packOutput = run('pnpm', [
    '--filter',
    name,
    'pack',
    '--pack-destination',
    temporaryDirectory,
  ]);
  const tarball = packOutput
    .split('\n')
    .map((line) => line.trim())
    .findLast((line) => line.endsWith('.tgz'));
  if (tarball === undefined) {
    throw new Error(`Could not locate packed tarball for ${name}`);
  }

  console.log(`publishing ${name}@${version} via OIDC trusted publishing`);
  run('npm', ['publish', tarball, '--provenance', '--access', 'public'], {
    stdio: 'inherit',
  });

  run('git', ['tag', `${name}@${version}`]);
  console.log(`published and tagged ${name}@${version}`);
  published.push(workspacePackage);
}

// What a failed command reported: its standard error, or the error's message.
const describeFailure = (error: unknown): string => {
  if (!(error instanceof Error)) {
    return 'an error that is not an Error';
  }
  return 'stderr' in error && typeof error.stderr === 'string'
    ? error.stderr
    : error.message;
};

if (published.length === 0) {
  console.log('Nothing to publish.');
} else {
  run('git', ['push', '--tags'], { stdio: 'inherit' });

  // Mirror each published version as a GitHub Release. Non-fatal: the package is
  // already on npm, so a Release-page failure must not fail the run. `--latest`
  // is off because no single package version is "the latest" of the monorepo.
  for (const { directory, name, version } of published) {
    const tag = `${name}@${version}`;
    try {
      // Read inside the `try`, as a failure to read it is no more fatal.
      const notes = changelogNotes(directory, version);
      run('gh', [
        'release',
        'create',
        tag,
        '--title',
        tag,
        '--notes',
        notes === '' ? tag : notes,
        '--latest=false',
      ]);
      console.log(`created GitHub release ${tag}`);
    } catch (error) {
      console.warn(
        `WARN: could not create GitHub release ${tag}: ${describeFailure(error)}`,
      );
    }
  }
}
