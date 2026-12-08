// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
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

/**
 * One file or symlink reduced to the fields the fingerprint hashes: its
 * tree-relative POSIX path, its kind, and a NUL-free value (a decimal `mtimeMs`,
 * a hex content digest, or a symlink target). Internal — collected here and
 * reused by the repo-only benchmark; not re-exported from the barrel.
 */
export interface Entry {
  readonly kind: 'file' | 'link';
  readonly path: string;
  readonly value: string;
}

/** How {@link fingerprintDirSync} summarizes each file. */
export type FingerprintKey = 'content' | 'mtime';

/** Options for {@link fingerprintDirSync}. */
export interface FingerprintOptions {
  /**
   * Hash algorithm — any name `crypto.createHash` accepts. Defaults to
   * `'sha256'`.
   */
  readonly algorithm?: string;
  /**
   * What to summarize each file by: `'mtime'` (fast — modification time only,
   * reads no bytes) or `'content'` (robust — a hash of the bytes, so it survives
   * a filesystem with coarse or reset timestamps). Defaults to `'mtime'`.
   */
  readonly key?: FingerprintKey;
}

const NUL = '\0';

/**
 * Walk `directory` and return its files and symlinks as sorted {@link Entry}
 * records, or `undefined` if `directory` does not exist; throws if `directory`
 * is not a directory.
 * Internal: shared with the repo-only benchmark so it fingerprints the exact
 * same entries. Not re-exported from the barrel.
 */
export function collectEntries(
  directory: string,
  key: FingerprintKey,
  algorithm: string,
): Entry[] | undefined {
  const root = path.resolve(directory);
  let rootStats: Stats | undefined;
  try {
    rootStats = statSync(root, { throwIfNoEntry: false });
  } catch {
    return undefined;
  }
  if (rootStats === undefined) {
    return undefined;
  }
  if (!rootStats.isDirectory()) {
    throw new Error(`fingerprintDirSync: not a directory: ${root}`);
  }

  // The walk appends to `entries` through this closure instead of receiving it
  // as an output parameter, so no function mutates an argument it was given.
  const entries: Entry[] = [];
  function walk(currentDirectory: string): void {
    for (const name of readdirSync(currentDirectory)) {
      const absolute = path.join(currentDirectory, name);
      let stats: Stats;
      try {
        // lstat classifies the entry without following links (so symlinked
        // directories are recorded, never descended — no loops, no escape).
        stats = lstatSync(absolute);
      } catch {
        continue; // the entry vanished mid-walk; skip it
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
              : createHash(algorithm)
                  .update(readFileSync(absolute))
                  .digest('hex'),
        });
      }
      // Sockets, FIFOs, and devices are skipped — no reproducible content.
    }
  }
  walk(root);
  entries.sort(compareByPath);
  return entries;
}

/**
 * Produce a stable, order-independent fingerprint (a hex digest) of a directory
 * tree. Two trees with the same files — same relative paths and same per-file
 * summary — fingerprint identically, whatever order the filesystem lists them
 * in; changing, adding, or removing a file changes the digest.
 *
 * Each file is summarized by its modification time (`key: 'mtime'`, the default
 * — fast, reads no bytes, ideal as a build cache key) or by a hash of its
 * contents (`key: 'content'` — robust against a filesystem whose timestamps are
 * coarse or get reset). Symlinks are recorded by their target (or mtime), never
 * followed, so the walk cannot loop or escape the tree. Empty directories do not
 * affect the result.
 *
 * Synchronous. Returns `''` for a directory that does not exist — so a missing
 * tree is falsy and distinct from a real but empty one, which hashes to a stable
 * non-empty value. Throws if `directory` exists but is not a directory.
 *
 * @param directory - The directory tree to fingerprint.
 * @param options - {@link FingerprintOptions}: `algorithm` and `key`.
 * @returns The hex digest, or `''` if `directory` does not exist.
 *
 * @example
 * ```ts
 * // A fast cache key from modification times:
 * const key = fingerprintDirSync('src');
 *
 * // A content hash that ignores timestamps:
 * const hash = fingerprintDirSync('dist', { key: 'content' });
 *
 * if (fingerprintDirSync('build') === '') {
 *   // the directory isn't there yet
 * }
 * ```
 */
// eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
export function fingerprintDirSync(
  directory: string,
  options: FingerprintOptions = {},
): string {
  const algorithm = options.algorithm ?? 'sha256';
  const entries = collectEntries(directory, options.key ?? 'mtime', algorithm);
  if (entries === undefined) {
    return '';
  }

  const hash = createHash(algorithm);
  for (const entry of entries) {
    // NUL field separators are unambiguous: neither a path nor the kind marker
    // can contain a NUL, and the value is a decimal mtime, a fixed-length hex
    // digest, or a symlink target — none of which contains a NUL either.
    hash.update(entry.path);
    hash.update(NUL);
    hash.update(entry.kind);
    hash.update(NUL);
    hash.update(entry.value);
    hash.update(NUL);
  }
  return hash.digest('hex');
}

// Code-unit order rather than `localeCompare`, so the fingerprint does not
// depend on the runtime's locale or ICU data.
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
