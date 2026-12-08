// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import { rmSync } from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

/* eslint-disable unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync) */
import { fingerprintDirSync } from './fingerprint-dir-sync';
import {
  fingerprintDirBuildString,
  fingerprintDirNaive,
} from './fingerprint-dir-sync.alternatives';
/* eslint-enable unicorn/name-replacements -- the imports it names end here */
import { createCollisionPair, createFingerprintTree } from './node.fixtures';

// Correctness is the gate, speed is the table. The chosen implementation is the
// oracle: an alternative earns a place in the benchmark only if it reproduces
// the chosen digest exactly across the corpus; a scheme that merely looks
// plausible gets a disqualifying assertion instead.
describe('fingerprintDirSync alternatives', () => {
  let tree: string;

  beforeEach(() => {
    tree = createFingerprintTree();
  });

  afterEach(() => {
    rmSync(tree, { force: true, recursive: true });
  });

  it('fingerprintDirBuildString matches fingerprintDirSync across the corpus', () => {
    for (const key of ['mtime', 'content'] as const) {
      for (const algorithm of ['sha256', 'sha512']) {
        expect(fingerprintDirBuildString(tree, { algorithm, key })).toBe(
          fingerprintDirSync(tree, { algorithm, key }),
        );
      }
    }
  });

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
