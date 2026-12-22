// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)

import { createHash } from 'node:crypto';
import type { Stats } from 'node:fs';
import {
  closeSync,
  constants,
  fstatSync,
  lstatSync,
  openSync,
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
 * The flags {@link digestFile} opens a file with. `O_NOFOLLOW` makes the open
 * fail on a symlink instead of following it, `O_NONBLOCK` makes it return at
 * once on a FIFO instead of waiting for a writer, and `O_NOCTTY` keeps a
 * terminal device from becoming the process's controlling terminal. Windows
 * has none of the three, so there the identity check in `digestFile` guards
 * alone. Internal: exported so a test can check the flags, which the FIFO test
 * cannot do without risking a hang. Not re-exported from the barrel.
 */
export const READ_FLAGS: number = /* @__PURE__ */ readFlags();

/**
 * Walk `directory` and return its files and symlinks as sorted {@link Entry}
 * records, or `undefined` if `directory` does not exist; throws if `directory`
 * is not a directory.
 * Internal: shared with the repo-only benchmark so it fingerprints the exact
 * same entries. Not re-exported from the barrel.
 *
 * @param directory - The directory tree to walk, resolved against the
 * process's working directory.
 * @param key - What each file's value is: its `mtimeMs` for `'mtime'`, or a
 * digest of its bytes for `'content'`.
 * @param algorithm - The hash algorithm of a `'content'` digest, a name
 * `crypto.createHash` accepts.
 * @returns The files and symlinks under `directory`, sorted by their
 * tree-relative POSIX paths in code-unit order, or `undefined` if `directory`
 * does not exist.
 *
 * @throws {Error} When `directory` is not a directory, and the error of a
 * directory or a file in the tree that cannot be read.
 *
 * @example
 * ```ts
 * collectEntries('src', 'mtime', 'sha256');
 * // => [{ kind: 'file', path: 'index.ts', value: '1797958578386.2864' }, …]
 * collectEntries('no-such-directory', 'mtime', 'sha256'); // => undefined
 * ```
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

  // The walk appends to `entries` through these closures instead of receiving
  // it as an output parameter, so no function mutates an argument it was given.
  const entries: Entry[] = [];
  // An `undefined` value is an entry replaced or removed between its lstat and
  // its read: it is skipped, as one that vanished before its lstat is.
  function record(
    kind: Entry['kind'],
    absolute: string,
    value: string | undefined,
  ): void {
    if (value !== undefined) {
      entries.push({
        kind,
        path: toPosix(path.relative(root, absolute)),
        value,
      });
    }
  }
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
        record(
          'link',
          absolute,
          key === 'mtime' ? String(stats.mtimeMs) : readLinkTarget(absolute),
        );
      } else if (stats.isFile()) {
        record(
          'file',
          absolute,
          key === 'mtime'
            ? String(stats.mtimeMs)
            : digestFile(absolute, stats, algorithm),
        );
      }
      // Sockets, FIFOs, and devices are skipped — no reproducible content.
    }
  }
  walk(root);
  entries.sort(compareByPath);
  return entries;
}

/**
 * Order two entries by path, in code-unit order rather than with
 * `localeCompare`, so the fingerprint does not depend on the runtime's locale
 * or ICU data.
 * Internal: exported so the tests can check each order directly, since which
 * comparisons a walk makes depends on the order the filesystem lists entries
 * in. Not re-exported from the barrel.
 *
 * @param a - One entry.
 * @param b - The entry to order it against.
 * @returns `-1` when `a`'s path sorts first, `1` when `b`'s does, and `0`
 * when the two are the same.
 *
 * @example
 * ```ts
 * compareByPath(
 *   { kind: 'file', path: 'B.txt', value: '1' },
 *   { kind: 'file', path: 'a.txt', value: '1' },
 * ); // => -1: 'B' (U+0042) sorts before 'a' (U+0061)
 * ```
 */
export function compareByPath(a: Entry, b: Entry): number {
  if (a.path < b.path) {
    return -1;
  }
  if (a.path > b.path) {
    return 1;
  }
  return 0;
}

/**
 * Hash the regular file the walk classified at `absolute`, read through a
 * descriptor so the bytes hashed are that file's and no other's: the open
 * refuses a symlink and does not wait on a FIFO ({@link READ_FLAGS}), and the
 * descriptor must be a regular file with the device and inode of `classified`,
 * the walk's lstat of the path. Returns `undefined` when the path no longer
 * names that file, because it was replaced or removed after the lstat, and
 * throws when it still does but cannot be read.
 * Internal: exported so the tests can replace the path between the lstat and
 * the read. Not re-exported from the barrel.
 *
 * @param absolute - The path the walk classified the file at.
 * @param classified - The walk's lstat of that path.
 * @param algorithm - The hash algorithm, a name `crypto.createHash` accepts.
 * @returns The hex digest of the file's bytes, or `undefined` when the path no
 * longer names the file the walk classified.
 *
 * @throws {Error} The error of an open or a read of the file, when the path
 * still names it.
 *
 * @example
 * ```ts
 * const absolute = path.resolve('package.json');
 * digestFile(absolute, lstatSync(absolute), 'sha256'); // => a 64-digit hex string
 * ```
 */
export function digestFile(
  absolute: string,
  classified: Stats,
  algorithm: string,
): string | undefined {
  let descriptor: number;
  try {
    descriptor = openSync(absolute, READ_FLAGS);
  } catch (error) {
    // The error a replaced entry raises depends on the platform and on what
    // replaced it (ELOOP for a symlink, but EMLINK on FreeBSD; ENXIO for a
    // socket on Linux, an error libuv has no name for on macOS), so look again
    // rather than match error codes.
    const current = lstatOrUndefined(absolute);
    if (current !== undefined && isSameFile(current, classified)) {
      throw error;
    }
    return undefined;
  }
  try {
    return isSameFile(fstatSync(descriptor), classified)
      ? createHash(algorithm).update(readFileSync(descriptor)).digest('hex')
      : undefined;
  } finally {
    closeSync(descriptor);
  }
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
 * followed, so the walk of a tree that is not changing cannot loop or escape
 * it. Empty directories do not affect the result.
 *
 * A tree that changes during the walk is fingerprinted as the walk finds it. A
 * file is read through a descriptor that refuses a symlink and does not wait on
 * a FIFO, and only if it is still the file the walk classified; an entry
 * replaced or removed in between is skipped. A directory replaced by a symlink
 * mid-walk can still lead the walk out of the tree, since Node has no way to
 * walk a tree by descriptor, so do not fingerprint a tree that someone less
 * trusted than the caller can change while the walk runs.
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

/**
 * The target of the symlink the walk classified at `absolute`, or `undefined`
 * when the path no longer names a symlink, because it was replaced or removed
 * after the lstat. The target is only a string, so a different symlink put in
 * its place is read like the original.
 * Internal: exported so the tests can replace the path between the lstat and
 * the read. Not re-exported from the barrel.
 *
 * @param absolute - The path the walk classified the symlink at.
 * @returns The symlink's target, as `readlink` reports it, or `undefined` when
 * the path no longer names a symlink.
 *
 * @example
 * ```ts
 * // With `latest` a symlink to `v2`:
 * readLinkTarget(path.resolve('latest')); // => 'v2'
 * ```
 */
export function readLinkTarget(absolute: string): string | undefined {
  try {
    return readlinkSync(absolute);
  } catch {
    // readlink needs nothing the walk's lstat did not, so after that lstat
    // succeeded it fails only when the path no longer names a symlink (EINVAL,
    // ENOENT, ENOTDIR) or the disk fails (EIO, and the walk skips an entry
    // whose lstat fails that way too). Either way the entry is skipped.
    return undefined;
  }
}

// A file put in place of another has its own inode. Comparing the type as well
// covers a filesystem that hands a removed file's inode number to whatever is
// created next.
function isSameFile(current: Stats, classified: Stats): boolean {
  return (
    current.isFile() &&
    current.dev === classified.dev &&
    current.ino === classified.ino
  );
}

function lstatOrUndefined(absolute: string): Stats | undefined {
  try {
    return lstatSync(absolute);
  } catch {
    return undefined;
  }
}

function readFlags(): number {
  // Node's types declare every open flag on every platform, but Windows lacks
  // these three; the zeros stand in for them there.
  const available: Partial<typeof constants> = constants;
  const flags = { O_NOCTTY: 0, O_NOFOLLOW: 0, O_NONBLOCK: 0, ...available };
  return (
    constants.O_RDONLY | flags.O_NOCTTY | flags.O_NOFOLLOW | flags.O_NONBLOCK
  );
}

function toPosix(relativePath: string): string {
  return path.sep === '/'
    ? relativePath
    : relativePath.split(path.sep).join('/');
}
