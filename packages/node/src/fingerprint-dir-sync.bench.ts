import { rmSync } from 'node:fs';

import { test } from 'vitest';

import { fingerprintDirBuildString } from './fingerprint-dir-sync.alternatives';
import { fingerprintDirSync } from './fingerprint-dir-sync';
import { createFingerprintTree } from './node.fixtures';

// Evidence for the claim in fingerprint-dir-sync.md: streaming the manifest into
// the hash costs no more than building it as one string, while avoiding that
// allocation. Run with `pnpm bench`. Content mode, so the time is dominated by
// hashing the files' bytes. Not a CI gate — microbenchmarks are too noisy — just
// reproducible evidence, snapshotted into the notes with an environment stamp.
// Correctness is enforced separately by fingerprint-dir-sync.alternatives.test.ts.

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
    rmSync(tree, { recursive: true, force: true });
  }
});
