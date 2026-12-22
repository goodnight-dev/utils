import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { Bump, BumpRelease, UmbrellaManifest } from './check-umbrella';
import { checkUmbrellaVersion, findShortfall, reachOf } from './check-umbrella';

const PREDICATE = '@goodnight-dev/predicate';
const STRING = '@goodnight-dev/string';
const UTILS = '@goodnight-dev/utils';

const UMBRELLA: UmbrellaManifest = {
  dependencies: { [PREDICATE]: 'workspace:*', [STRING]: 'workspace:*' },
  name: UTILS,
  version: '0.6.0',
};

/** The umbrella from 1.0.0 on. */
const STABLE_UMBRELLA: UmbrellaManifest = { ...UMBRELLA, version: '1.0.0' };

function release(name: string, type: Bump, oldVersion: string): BumpRelease {
  return { name, oldVersion, type };
}

describe('reachOf', () => {
  it.each([
    ['major', '1.2.3', 'breaking'],
    ['minor', '1.2.3', 'feature'],
    ['patch', '1.2.3', 'fix'],
    ['major', '0.7.0', 'breaking'],
    ['minor', '0.7.0', 'breaking'],
    ['patch', '0.7.0', 'feature'],
    ['minor', '0.0.3', 'breaking'],
    ['patch', '0.0.3', 'breaking'],
    ['none', '0.7.0', 'none'],
    ['major', '1.0.0-rc.0', 'breaking'],
    ['patch', '1.0.0-rc.0', 'fix'],
  ] as const)('reads a %s from %s as %s', (type, oldVersion, reach) => {
    expect(reachOf(type, oldVersion)).toBe(reach);
  });
});

describe('findShortfall', () => {
  it('finds a re-exported minor under an umbrella patch, as in utils 0.5.4', () => {
    const predicate = release(PREDICATE, 'minor', '0.7.0');
    expect(
      findShortfall(UMBRELLA, [predicate, release(UTILS, 'patch', '0.6.0')]),
    ).toStrictEqual({ bump: 'minor', planned: 'patch', releases: [predicate] });
  });

  it('finds a re-exported release the plan leaves the umbrella out of', () => {
    const string = release(STRING, 'patch', '0.6.2');
    expect(findShortfall(UMBRELLA, [string])).toStrictEqual({
      bump: 'patch',
      planned: 'none',
      releases: [string],
    });
  });

  it('lists every release that goes further, and one bump that covers them all', () => {
    const predicate = release(PREDICATE, 'minor', '0.7.0');
    const string = release(STRING, 'patch', '0.6.2');
    expect(findShortfall(UMBRELLA, [string, predicate])).toStrictEqual({
      bump: 'minor',
      planned: 'none',
      releases: [string, predicate],
    });
  });

  it.each<[Bump, Bump]>([
    ['patch', 'patch'],
    ['minor', 'minor'],
    ['major', 'major'],
    ['patch', 'minor'],
  ])(
    'accepts a re-exported %s under an umbrella %s at 0.x',
    (leaf, umbrella) => {
      expect(
        findShortfall(UMBRELLA, [
          release(PREDICATE, leaf, '0.7.0'),
          release(UTILS, umbrella, '0.6.0'),
        ]),
      ).toBeUndefined();
    },
  );

  it("accepts an umbrella minor at 0.x for a package's move to 1.0.0", () => {
    expect(
      findShortfall(UMBRELLA, [
        release(PREDICATE, 'major', '0.7.0'),
        release(UTILS, 'minor', '0.6.0'),
      ]),
    ).toBeUndefined();
  });

  it('accepts an umbrella patch at 0.x for a re-exported minor from 1.0.0 on', () => {
    expect(
      findShortfall(UMBRELLA, [
        release(PREDICATE, 'minor', '1.0.0'),
        release(UTILS, 'patch', '0.6.0'),
      ]),
    ).toBeUndefined();
  });

  it.each<[Bump, Bump]>([
    ['minor', 'patch'],
    ['major', 'patch'],
    ['major', 'minor'],
  ])(
    'asks for more than an umbrella %2$s from 1.0.0 on under a re-exported %1$s',
    (leaf, umbrella) => {
      const predicate = release(PREDICATE, leaf, '1.0.0');
      expect(
        findShortfall(STABLE_UMBRELLA, [
          predicate,
          release(UTILS, umbrella, '1.0.0'),
        ]),
      ).toStrictEqual({ bump: leaf, planned: umbrella, releases: [predicate] });
    },
  );

  it('ignores a package the umbrella does not re-export', () => {
    expect(
      findShortfall(UMBRELLA, [
        release('@goodnight-dev/async', 'minor', '0.1.0'),
      ]),
    ).toBeUndefined();
  });
});

// The repository's own Changesets config, in a workspace of two packages, so
// these tests also hold Changesets to the behavior the check exists for: a
// leaf's minor, alone, gives the umbrella only a patch.
describe('checkUmbrellaVersion', () => {
  let root: string;

  function write(file: string, content: string): void {
    const target = path.join(root, file);
    mkdirSync(path.dirname(target), { recursive: true });
    writeFileSync(target, content);
  }

  // A changeset that bumps `name` by a minor.
  function writeMinorChangeset(file: string, name: string): void {
    write(
      path.join('.changeset', file),
      `---\n'${name}': minor\n---\n\nA change.\n`,
    );
  }

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), 'umbrella-version-'));
    write(
      'package.json',
      JSON.stringify({ name: 'monorepo', private: true, version: '0.0.0' }),
    );
    write('pnpm-workspace.yaml', "packages:\n  - 'packages/*'\n");
    write(
      'packages/predicate/package.json',
      JSON.stringify({ name: PREDICATE, version: '0.7.0' }),
    );
    write('packages/utils/package.json', JSON.stringify(UMBRELLA));
    write(
      '.changeset/config.json',
      readFileSync(
        path.join(import.meta.dirname, '..', '.changeset', 'config.json'),
        'utf8',
      ),
    );
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('passes a plan with no changesets', async () => {
    await expect(checkUmbrellaVersion(root)).resolves.toBeUndefined();
  });

  it('fails a plan that bumps a re-exported package by a minor alone', async () => {
    writeMinorChangeset('leaf.md', PREDICATE);
    await expect(checkUmbrellaVersion(root)).resolves.toBe(
      [
        `In the pending release plan, ${UTILS} 0.6.0 takes a patch, less than a package it re-exports:`,
        `  ${PREDICATE} 0.7.0 takes a minor`,
        `Add a changeset that bumps ${UTILS} by a minor or more; see "The umbrella's version" in CONTRIBUTING.md.`,
      ].join('\n'),
    );
  });

  it('passes once a changeset bumps the umbrella as far', async () => {
    writeMinorChangeset('leaf.md', PREDICATE);
    writeMinorChangeset('umbrella.md', UTILS);
    await expect(checkUmbrellaVersion(root)).resolves.toBeUndefined();
  });

  it.each([
    ['no version', { name: UTILS }],
    [
      'a dependency without a range',
      { ...UMBRELLA, dependencies: { [PREDICATE]: true } },
    ],
  ])('throws for an umbrella manifest with %s', async (_, manifest) => {
    write('packages/utils/package.json', JSON.stringify(manifest));
    await expect(checkUmbrellaVersion(root)).rejects.toThrow(TypeError);
  });
});
