// Comparison fingerprintDirSync implementations, kept runnable so the benchmark
// can compare combine strategies and the parity test can prove which are
// actually correct. Repo-only: never re-exported from the barrel, never shipped
// in `dist`. The chosen implementation in `fingerprint-dir-sync.ts` is the
// single source of truth; these exist only for comparison.

import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

import { collectEntries } from './fingerprint-dir-sync';

import type { FingerprintOptions } from './fingerprint-dir-sync';

/**
 * Correct, and byte-for-byte identical in output to `fingerprintDirSync`: it
 * reduces the directory to the same sorted entries, then materializes the whole
 * NUL-delimited manifest as one string and hashes it in a single pass, where the
 * chosen implementation streams the same bytes into the hash incrementally.
 * Hashing `a + b` equals hashing `a` then `b`, so the digests match — the only
 * difference is the allocation of the manifest. Benchmarked against the chosen
 * streaming combine in `fingerprint-dir-sync.bench.ts`.
 */
export function fingerprintDirBuildString(
  dir: string,
  options: FingerprintOptions = {},
): string {
  const algorithm = options.algorithm ?? 'sha256';
  const entries = collectEntries(dir, options.key ?? 'mtime', algorithm);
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
export function fingerprintDirNaive(dir: string): string {
  const files: string[] = [];
  walkFiles(dir, dir, files);
  files.sort();

  const hash = createHash('sha256');
  for (const relativePath of files) {
    hash.update(relativePath);
    hash.update(readFileSync(join(dir, relativePath)));
  }
  return hash.digest('hex');
}

function walkFiles(root: string, directory: string, out: string[]): void {
  for (const name of readdirSync(directory)) {
    const absolute = join(directory, name);
    const stats = statSync(absolute);
    if (stats.isDirectory()) {
      walkFiles(root, absolute, out);
    } else if (stats.isFile()) {
      out.push(toPosix(relative(root, absolute)));
    }
  }
}

function toPosix(path: string): string {
  return sep === '/' ? path : path.split(sep).join('/');
}
