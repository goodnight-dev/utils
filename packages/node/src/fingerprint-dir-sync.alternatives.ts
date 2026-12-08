// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
// Comparison fingerprintDirSync implementations, kept runnable so the benchmark
// can compare combine strategies and the parity test can prove which are
// actually correct. Repo-only: never re-exported from the barrel, never shipped
// in `dist`. The chosen implementation in `fingerprint-dir-sync.ts` is the
// single source of truth; these exist only for comparison.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

import type { FingerprintOptions } from './fingerprint-dir-sync';

import { collectEntries } from './fingerprint-dir-sync';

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

function toPosix(relativePath: string): string {
  return path.sep === '/'
    ? relativePath
    : relativePath.split(path.sep).join('/');
}
