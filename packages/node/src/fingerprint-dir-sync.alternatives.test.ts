// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import { createHash } from 'node:crypto';
import {
  lstatSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';

import type { FingerprintOptions } from './fingerprint-dir-sync';

/* eslint-disable unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync) */
import { digestFile, fingerprintDirSync } from './fingerprint-dir-sync';
import {
  digestFileByPath,
  fingerprintDirBuildString,
  fingerprintDirByPath,
  fingerprintDirNaive,
} from './fingerprint-dir-sync.alternatives';
/* eslint-enable unicorn/name-replacements -- the imports it names end here */
import {
  createCollisionPair,
  createFingerprintTree,
  createManyFilesTree,
} from './node.fixtures';

// Both keys, each under the default algorithm and one with a longer digest.
const PARITY_OPTIONS: readonly FingerprintOptions[] = [
  { algorithm: 'sha256', key: 'content' },
  { algorithm: 'sha256', key: 'mtime' },
  { algorithm: 'sha512', key: 'content' },
  { algorithm: 'sha512', key: 'mtime' },
];

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative earns a place in the benchmark only if it reproduces
// the chosen digest exactly across the corpus; a scheme that merely looks
// plausible gets a disqualifying assertion instead.
describe('fingerprintDirSync alternatives', () => {
  let manyFiles: string;
  let tree: string;

  beforeAll(() => {
    manyFiles = createManyFilesTree();
  });

  beforeEach(() => {
    tree = createFingerprintTree();
  });

  afterEach(() => {
    rmSync(tree, { force: true, recursive: true });
  });

  afterAll(() => {
    rmSync(manyFiles, { force: true, recursive: true });
  });

  it('fingerprintDirBuildString matches fingerprintDirSync across the corpus', () => {
    for (const options of PARITY_OPTIONS) {
      expect(fingerprintDirBuildString(tree, options)).toBe(
        fingerprintDirSync(tree, options),
      );
    }
  });

  it('fingerprintDirByPath matches fingerprintDirSync across the corpus', () => {
    for (const root of [tree, manyFiles]) {
      for (const options of PARITY_OPTIONS) {
        expect(fingerprintDirByPath(root, options)).toBe(
          fingerprintDirSync(root, options),
        );
      }
    }
  });

  it.skipIf(process.platform === 'win32')(
    'fingerprintDirByPath is disqualified — its read follows a symlink swapped in after the lstat',
    () => {
      const outside = mkdtempSync(path.join(tmpdir(), 'node-outside-'));
      try {
        const secret = path.join(outside, 'secret.txt');
        writeFileSync(secret, 'outside the tree');
        const file = path.join(tree, 'README');
        const classified = lstatSync(file); // the walk sees a regular file...
        rmSync(file); // ...and a writer swaps in a symlink before the read
        symlinkSync(secret, file);
        // The chosen read refuses the symlink...
        expect(digestFile(file, classified, 'sha256')).toBeUndefined();
        // ...where the original read follows it out of the tree.
        expect(digestFileByPath(file, 'sha256')).toBe(
          createHash('sha256').update('outside the tree').digest('hex'),
        );
      } finally {
        rmSync(outside, { force: true, recursive: true });
      }
    },
  );

  it('fingerprintDirNaive is disqualified — it collides on distinct trees', () => {
    const { left, right } = createCollisionPair();
    try {
      // The chosen scheme keeps the two trees distinct...
      expect(fingerprintDirSync(left, { key: 'content' })).not.toBe(
        fingerprintDirSync(right, { key: 'content' }),
      );
      // ...where the un-delimited naive scheme hashes them identically.
      expect(fingerprintDirNaive(left)).toBe(fingerprintDirNaive(right));
    } finally {
      rmSync(left, { force: true, recursive: true });
      rmSync(right, { force: true, recursive: true });
    }
  });
});
