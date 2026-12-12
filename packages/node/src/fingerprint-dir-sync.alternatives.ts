// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
// Comparison fingerprintDirSync implementations, kept runnable so the benchmark
// can compare combine and read strategies and the parity tests can prove which
// are actually correct. Repo-only: never re-exported from the barrel, never
// shipped in `dist`. The chosen implementation in `fingerprint-dir-sync.ts` is
// the single source of truth; these exist only for comparison.

import type { Stats } from 'node:fs';

import { createHash } from 'node:crypto';
import {
  lstatSync,
  readdirSync,
  readFileSync,
  readlinkSync,
  statSync,
} from 'node:fs';
import path from 'node:path';

import type { Entry, FingerprintOptions } from './fingerprint-dir-sync';

import { collectEntries } from './fingerprint-dir-sync';

const NUL = '\0';

/**
 * The original read of a file: by path, after the walk's lstat, so it reads
 * whatever the path names by then, through a symlink put in place of the file
 * or from a FIFO. It is a function of its own, as the chosen read is, so the
 * benchmark compares the two reads in the same shape; and because CodeQL's
 * `js/file-system-race` query pairs a check with a use inside one function,
 * this deliberately unsafe comparison raises no alert of its own.
 */
export function digestFileByPath(absolute: string, algorithm: string): string {
  return createHash(algorithm).update(readFileSync(absolute)).digest('hex');
}

/**
 * Correct, and byte-for-byte identical in output to `fingerprintDirSync`: it
 * reduces the directory to the same sorted entries, then materializes the whole
 * NUL-delimited manifest as one string and hashes it in a single pass, where the
 * chosen implementation streams the same bytes into the hash incrementally.
 * Hashing `a + b` equals hashing `a` then `b`, so the digests match — the only
 * difference is the allocation of the manifest. Benchmarked against the chosen
 * streaming combine in `fingerprint-dir-sync.bench.ts`.
 */
// eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
export function fingerprintDirBuildString(
  directory: string,
  options: FingerprintOptions = {},
): string {
  const algorithm = options.algorithm ?? 'sha256';
  const entries = collectEntries(directory, options.key ?? 'mtime', algorithm);
  if (entries === undefined) {
    return '';
  }
  const manifest = entries
    .map((entry) => `${entry.path}\0${entry.kind}\0${entry.value}\0`)
    .join('');
  return createHash(algorithm).update(manifest).digest('hex');
}

/**
 * The original implementation, kept to measure what reading through a
 * descriptor costs. It classifies each entry with `lstatSync` and then reads it
 * again by path, so a writer that replaces a file between the two calls decides
 * what is read: a symlink put in its place is followed out of the tree, and a
 * FIFO blocks the read until something writes to it. On a tree that does not
 * change during the walk, its digest is byte-for-byte that of
 * `fingerprintDirSync` (the parity test); the disqualifying test shows its read
 * following a swapped-in symlink. Benchmarked against the chosen implementation
 * in `fingerprint-dir-sync.bench.ts`.
 */
// eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
export function fingerprintDirByPath(
  directory: string,
  options: FingerprintOptions = {},
): string {
  const algorithm = options.algorithm ?? 'sha256';
  const key = options.key ?? 'mtime';
  const root = path.resolve(directory);
  let rootStats: Stats | undefined;
  try {
    rootStats = statSync(root, { throwIfNoEntry: false });
  } catch {
    return '';
  }
  if (rootStats === undefined) {
    return '';
  }
  if (!rootStats.isDirectory()) {
    throw new Error(`fingerprintDirSync: not a directory: ${root}`);
  }

  const entries: Entry[] = [];
  function walk(currentDirectory: string): void {
    for (const name of readdirSync(currentDirectory)) {
      const absolute = path.join(currentDirectory, name);
      let stats: Stats;
      try {
        stats = lstatSync(absolute);
      } catch {
        continue;
      }

      if (stats.isDirectory()) {
        walk(absolute);
      } else if (stats.isSymbolicLink()) {
        entries.push({
          kind: 'link',
          path: toPosix(path.relative(root, absolute)),
          value:
            key === 'mtime' ? String(stats.mtimeMs) : readlinkSync(absolute),
        });
      } else if (stats.isFile()) {
        entries.push({
          kind: 'file',
          path: toPosix(path.relative(root, absolute)),
          value:
            key === 'mtime'
              ? String(stats.mtimeMs)
              : digestFileByPath(absolute, algorithm),
        });
      }
    }
  }
  walk(root);
  entries.sort(compareByPath);

  const hash = createHash(algorithm);
  for (const entry of entries) {
    hash.update(entry.path);
    hash.update(NUL);
    hash.update(entry.kind);
    hash.update(NUL);
    hash.update(entry.value);
    hash.update(NUL);
  }
  return hash.digest('hex');
}

/**
 * The naive "concatenate path and bytes, hash once" fingerprint — no field
 * separator, no per-file digest. Disqualified: without a delimiter a path and
 * its content run together, so two different trees can flatten to the same
 * bytes — `{ 'ab' -> 'c' }` and `{ 'a' -> 'bc' }` both become `"abc"`.
 * `fingerprint-dir-sync.alternatives.test.ts` proves the collision, which the
 * chosen implementation's NUL delimiters avoid. Content-mode only; kept as a
 * cautionary example, never a candidate.
 */
// eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
export function fingerprintDirNaive(directory: string): string {
  const files: string[] = [];
  function walkFiles(currentDirectory: string): void {
    for (const name of readdirSync(currentDirectory)) {
      const absolute = path.join(currentDirectory, name);
      const stats = statSync(absolute);
      if (stats.isDirectory()) {
        walkFiles(absolute);
      } else if (stats.isFile()) {
        files.push(toPosix(path.relative(directory, absolute)));
      }
    }
  }
  walkFiles(directory);
  files.sort((a, b) => Number(a > b) - Number(a < b));

  const hash = createHash('sha256');
  for (const relativePath of files) {
    hash.update(relativePath);
    hash.update(readFileSync(path.join(directory, relativePath)));
  }
  return hash.digest('hex');
}

function compareByPath(a: Entry, b: Entry): number {
  if (a.path < b.path) {
    return -1;
  }
  if (a.path > b.path) {
    return 1;
  }
  return 0;
}

function toPosix(relativePath: string): string {
  return path.sep === '/'
    ? relativePath
    : relativePath.split(path.sep).join('/');
}
