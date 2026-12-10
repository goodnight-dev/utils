// Shared filesystem fixtures for the node package's tests, benchmark, and parity
// checks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`. Unlike
// the pure packages, whose corpus is an array of in-memory inputs, a directory
// function's input is a directory — so these build real trees on disk.

import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

/** `rwxr-xr-x`: a file anyone may execute. */
export const EXECUTABLE_MODE = 0o755;

/** `rw-r--r--`: a file no one may execute. */
export const NON_EXECUTABLE_MODE = 0o644;

// The tree's file sizes: enough bytes that hashing them dominates a benchmark.
const README_LINES = 100;
const SOURCE_LINES = 5_000;
const DATA_ENTRIES = 5_000;
const BYTES_PER_KIB = 1_024;
const BLOB_KIB = 512;
const BLOB_FILL_BYTE = 0x07;

// The many-files tree's shape: about a thousand files of a few hundred bytes,
// like a source tree, so the per-file system calls outweigh the hashing.
const MANY_FILES_DIRECTORIES = 20;
const MANY_FILES_PER_DIRECTORY = 50;
const MANY_FILES_LINES = 10;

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
  const left = mkdtempSync(path.join(tmpdir(), 'node-collide-l-'));
  const right = mkdtempSync(path.join(tmpdir(), 'node-collide-r-'));
  writeFileSync(path.join(left, 'ab'), 'c');
  writeFileSync(path.join(right, 'a'), 'bc');
  return { left, right };
}

/**
 * A deterministic tree with enough bytes that `key: 'content'` spends its time
 * hashing file contents — so a benchmark over it measures that work, not fixed
 * per-call overhead. The caller is responsible for removing the returned root.
 */
export function createFingerprintTree(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'node-fixtures-'));
  mkdirSync(path.join(root, 'src', 'deep'), { recursive: true });
  mkdirSync(path.join(root, 'assets'));
  writeFileSync(path.join(root, 'README'), 'readme\n'.repeat(README_LINES));
  writeFileSync(
    path.join(root, 'src', 'index.ts'),
    'export const x = 1;\n'.repeat(SOURCE_LINES),
  );
  writeFileSync(
    path.join(root, 'src', 'deep', 'data.json'),
    JSON.stringify(Array.from({ length: DATA_ENTRIES }, (_, index) => index)),
  );
  writeFileSync(
    path.join(root, 'assets', 'blob.bin'),
    Buffer.alloc(BLOB_KIB * BYTES_PER_KIB, BLOB_FILL_BYTE),
  );
  return root;
}

/**
 * A deterministic tree of many small files (1,000 in 20 directories), where
 * `key: 'content'` spends its time on the work done once per file (classifying,
 * opening, and reading it) rather than on hashing bytes, so a benchmark over it
 * measures that per-file work. The caller is responsible for removing the
 * returned root.
 */
export function createManyFilesTree(): string {
  const root = mkdtempSync(path.join(tmpdir(), 'node-many-files-'));
  for (
    let directoryIndex = 0;
    directoryIndex < MANY_FILES_DIRECTORIES;
    directoryIndex += 1
  ) {
    const directory = path.join(root, `module-${String(directoryIndex)}`);
    mkdirSync(directory);
    for (
      let fileIndex = 0;
      fileIndex < MANY_FILES_PER_DIRECTORY;
      fileIndex += 1
    ) {
      writeFileSync(
        path.join(directory, `file-${String(fileIndex)}.ts`),
        `export const value = ${String(fileIndex)};\n`.repeat(MANY_FILES_LINES),
      );
    }
  }
  return root;
}
