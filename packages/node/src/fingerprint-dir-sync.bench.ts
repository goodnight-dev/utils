// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)

import { rmSync } from 'node:fs';
import { test } from 'vitest';

/* eslint-disable unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync) */
import { fingerprintDirSync } from './fingerprint-dir-sync';
import {
  fingerprintDirBuildString,
  fingerprintDirByPath,
} from './fingerprint-dir-sync.alternatives';
/* eslint-enable unicorn/name-replacements -- the imports it names end here */
import { createFingerprintTree, createManyFilesTree } from './node.fixtures';

// Evidence for the claims in fingerprint-dir-sync.md. Run with `pnpm bench`.
// Content mode throughout. The first block measures the combine: streaming the
// manifest into the hash costs no more than building it as one string, over a
// tree whose time goes to hashing the files' bytes. The second measures the
// read: what reading each file through a descriptor costs against reading it
// again by path, over a tree of many small files, where that per-file work
// dominates. Not a CI gate — microbenchmarks are too noisy — just reproducible
// evidence, snapshotted into the notes with an environment stamp. Correctness
// is enforced separately by fingerprint-dir-sync.alternatives.test.ts.

// A fingerprint of the many-files tree takes about 25 ms, so the default
// sampling window yields a few dozen samples; this one yields a few hundred.
const MANY_FILES_TIME_MS = 6_000;

test('fingerprintDirSync (content)', async ({ bench }) => {
  const tree = createFingerprintTree();
  try {
    await bench.compare(
      bench('fingerprintDirSync (chosen, streaming combine)', () => {
        fingerprintDirSync(tree, { key: 'content' });
      }),
      bench('fingerprintDirBuildString (materialized manifest)', () => {
        fingerprintDirBuildString(tree, { key: 'content' });
      }),
    );
  } finally {
    rmSync(tree, { force: true, recursive: true });
  }
});

test('fingerprintDirSync (content, many small files)', async ({ bench }) => {
  const tree = createManyFilesTree();
  try {
    await bench.compare(
      bench('fingerprintDirSync (chosen, read through a descriptor)', () => {
        fingerprintDirSync(tree, { key: 'content' });
      }),
      bench('fingerprintDirByPath (original, read again by path)', () => {
        fingerprintDirByPath(tree, { key: 'content' });
      }),
      { time: MANY_FILES_TIME_MS },
    );
  } finally {
    rmSync(tree, { force: true, recursive: true });
  }
});
