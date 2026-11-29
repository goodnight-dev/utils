// Shared filesystem fixtures for the node package's benchmark and parity checks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`. Unlike
// the pure packages, whose corpus is an array of in-memory inputs, a directory
// function's input is a directory — so these build real trees on disk.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

/**
 * A deterministic tree with enough bytes that `key: 'content'` spends its time
 * hashing file contents — so a benchmark over it measures that work, not fixed
 * per-call overhead. The caller is responsible for removing the returned root.
 */
export function createFingerprintTree(): string {
  const root = mkdtempSync(join(tmpdir(), 'node-fixtures-'));
  mkdirSync(join(root, 'src', 'deep'), { recursive: true });
  mkdirSync(join(root, 'assets'));
  writeFileSync(join(root, 'README'), 'readme\n'.repeat(100));
  writeFileSync(
    join(root, 'src', 'index.ts'),
    'export const x = 1;\n'.repeat(5_000),
  );
  writeFileSync(
    join(root, 'src', 'deep', 'data.json'),
    JSON.stringify(Array.from({ length: 5_000 }, (_, index) => index)),
  );
  writeFileSync(join(root, 'assets', 'blob.bin'), Buffer.alloc(512 * 1024, 7));
  return root;
}

/** Two independently-rooted trees for {@link createCollisionPair}. */
export interface CollisionPair {
  readonly left: string;
  readonly right: string;
}

/**
 * Two *different* trees that a naive, un-delimited manifest fingerprints the
 * same: `{ 'ab' -> 'c' }` and `{ 'a' -> 'bc' }` both flatten to the bytes
 * `"abc"` when a path and its content are concatenated without a separator. A
 * correct scheme keeps them distinct. The caller removes both returned roots.
 */
export function createCollisionPair(): CollisionPair {
  const left = mkdtempSync(join(tmpdir(), 'node-collide-l-'));
  const right = mkdtempSync(join(tmpdir(), 'node-collide-r-'));
  writeFileSync(join(left, 'ab'), 'c');
  writeFileSync(join(right, 'a'), 'bc');
  return { left, right };
}
