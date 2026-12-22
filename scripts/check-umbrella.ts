// Checks the pending release plan against the umbrella's version rule:
// `@goodnight-dev/utils` moves its version at least as far as every package it
// re-exports.
//
// Changesets bumps a dependent by a patch when one of its dependencies is
// released (`updateInternalDependencies: "patch"` in `.changeset/config.json`),
// whatever the dependency's own bump. So `utils` 0.5.4 re-exported
// `predicate` 0.7.0's breaking change as a patch, which a `^0.5.3` range
// accepts. A changeset that bumps the umbrella as far prevents that; this
// check fails `pnpm check` until there is one.
//
// "As far" means as far as a caret range sees it, not the bump's name. Below
// 1.0.0 a minor leaves the range, as a major does from 1.0.0 on, and a patch,
// the one step the range accepts, may carry a feature. So a minor of an
// umbrella still at 0.x covers a package's first major, its move to 1.0.0.
//
// The plan is read as `changeset status` reads it, but without that command's
// failure when a package changed with no changeset, which would fail every
// branch before its changeset and the Version Packages pull request.
//
// Run with `pnpm check:umbrella`; Node runs this file directly.

import { getReleasePlan } from '@changesets/get-release-plan';
import { readFileSync } from 'node:fs';
import path from 'node:path';

/** A version bump, as a changeset names it. */
export type Bump = 'major' | 'minor' | 'patch';

/** A pending release that bumps its package. */
export interface BumpRelease {
  /** The package's name. */
  readonly name: string;
  /** The package's current version, which the release bumps. */
  readonly oldVersion: string;
  /** How far the release moves the package's version. */
  readonly type: Bump;
}

/**
 * A package the release plan names but leaves at its version, which the plan
 * may not know.
 */
export interface NoneRelease {
  /** The package's name. */
  readonly name: string;
  /** The package's current version, if the plan knows it. */
  readonly oldVersion: string | undefined;
  /** No bump. */
  readonly type: 'none';
}

/** One package's pending release: the fields of the release plan this reads. */
export type PendingRelease = BumpRelease | NoneRelease;

/** How far a release goes, as a caret range on the old version sees it. */
export type Reach = (typeof REACHES)[number];

/** What the umbrella's pending release falls short of. */
export interface Shortfall {
  /** The smallest bump of the umbrella that covers every release below. */
  readonly bump: Bump;
  /** The umbrella's bump in the plan as it stands. */
  readonly planned: PendingRelease['type'];
  /** The re-exported packages whose releases go further than the umbrella's. */
  readonly releases: readonly BumpRelease[];
}

/** The fields of the umbrella's manifest this reads. */
export interface UmbrellaManifest {
  /** The packages it depends on, which are the packages it re-exports. */
  readonly dependencies?: Readonly<Record<string, string>>;
  /** Its name. */
  readonly name: string;
  /** Its current version. */
  readonly version: string;
}

/** Every reach, from no change to one the caret range rejects. */
const REACHES = ['none', 'fix', 'feature', 'breaking'] as const;

/** Every bump, smallest first. */
const BUMPS = ['patch', 'minor', 'major'] as const;

/**
 * What a caret range makes of each bump from 1.0.0 on: semver's own reading.
 */
const REACH_FROM_1_0_0: Readonly<Record<PendingRelease['type'], Reach>> = {
  major: 'breaking',
  minor: 'feature',
  none: 'none',
  patch: 'fix',
};

/**
 * What a caret range makes of each bump from 0.1.0 up to 1.0.0: a minor leaves
 * the range, and a patch, the one step it accepts, may carry a feature.
 */
const REACH_BELOW_1_0_0: Readonly<Record<PendingRelease['type'], Reach>> = {
  major: 'breaking',
  minor: 'breaking',
  none: 'none',
  patch: 'feature',
};

/**
 * What a caret range makes of each bump below 0.1.0: `^0.0.z` accepts only
 * itself.
 */
const REACH_BELOW_0_1_0: Readonly<Record<PendingRelease['type'], Reach>> = {
  major: 'breaking',
  minor: 'breaking',
  none: 'none',
  patch: 'breaking',
};

/**
 * Reads the umbrella's manifest and the pending release plan under `root`.
 * Returns why the umbrella's release falls short, or `undefined` when it
 * goes at least as far as every package it re-exports. Rejects with a
 * `TypeError` when the manifest lacks a name or a version.
 */
export async function checkUmbrellaVersion(
  root: string,
): Promise<string | undefined> {
  const manifestPath = path.join(root, 'packages', 'utils', 'package.json');
  const manifest: unknown = JSON.parse(readFileSync(manifestPath, 'utf8'));
  if (!isUmbrellaManifest(manifest)) {
    throw new TypeError(
      `${manifestPath} is not a package manifest with a name and a version.`,
    );
  }
  const plan = await getReleasePlan(root);
  const shortfall = findShortfall(manifest, plan.releases);
  return shortfall === undefined
    ? undefined
    : describeShortfall(manifest, shortfall);
}

/** Explains a shortfall, and the changeset that fixes it. */
export function describeShortfall(
  umbrella: Readonly<UmbrellaManifest>,
  shortfall: Readonly<Shortfall>,
): string {
  return [
    `In the pending release plan, ${umbrella.name} ${umbrella.version} takes ${describeBump(shortfall.planned)}, less than a package it re-exports:`,
    ...shortfall.releases.map(
      (release) =>
        `  ${release.name} ${release.oldVersion} takes ${describeBump(release.type)}`,
    ),
    `Add a changeset that bumps ${umbrella.name} by a ${shortfall.bump} or more; see "The umbrella's version" in CONTRIBUTING.md.`,
  ].join('\n');
}

/**
 * Compares the umbrella's pending release with those of the packages it
 * re-exports, and returns what it falls short of, or `undefined` when it goes
 * at least as far as each of them.
 */
export function findShortfall(
  umbrella: Readonly<UmbrellaManifest>,
  releases: readonly PendingRelease[],
): Shortfall | undefined {
  const reexported = new Set(Object.keys(umbrella.dependencies ?? {}));
  const planned =
    releases.find((release) => release.name === umbrella.name)?.type ?? 'none';
  const reach = reachOf(planned, umbrella.version);
  const short = releases
    .filter((release) => release.type !== 'none')
    .filter(
      (release) =>
        reexported.has(release.name) &&
        isFurther(reachOf(release.type, release.oldVersion), reach),
    );
  if (short.length === 0) {
    return undefined;
  }
  const bump =
    BUMPS.find((type) =>
      short.every(
        (release) =>
          !isFurther(
            reachOf(release.type, release.oldVersion),
            reachOf(type, umbrella.version),
          ),
      ),
    ) ?? 'major';
  return { bump, planned, releases: short };
}

/** How far a bump from `oldVersion` goes, as a caret range on it sees it. */
export function reachOf(
  type: PendingRelease['type'],
  oldVersion: string,
): Reach {
  const [major, minor] = oldVersion.split('.').map(Number);
  if (major !== 0) {
    return REACH_FROM_1_0_0[type];
  }
  return minor === 0 ? REACH_BELOW_0_1_0[type] : REACH_BELOW_1_0_0[type];
}

function describeBump(type: PendingRelease['type']): string {
  return type === 'none' ? 'no bump' : `a ${type}`;
}

function isFurther(reach: Reach, than: Reach): boolean {
  return REACHES.indexOf(reach) > REACHES.indexOf(than);
}

function isStringRecord(
  value: unknown,
): value is Readonly<Record<string, string>> {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((entry: unknown) => typeof entry === 'string')
  );
}

function isUmbrellaManifest(value: unknown): value is UmbrellaManifest {
  return (
    typeof value === 'object' &&
    value !== null &&
    'name' in value &&
    typeof value.name === 'string' &&
    'version' in value &&
    typeof value.version === 'string' &&
    (!('dependencies' in value) || isStringRecord(value.dependencies))
  );
}

if (import.meta.main) {
  const problem = await checkUmbrellaVersion(
    path.join(import.meta.dirname, '..'),
  );
  if (problem !== undefined) {
    console.error(problem);
    process.exitCode = 1;
  }
}
