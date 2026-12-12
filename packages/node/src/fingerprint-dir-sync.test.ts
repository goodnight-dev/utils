// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  chmodSync,
  closeSync,
  constants,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  openSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import {
  digestFile,
  // eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
  fingerprintDirSync,
  READ_FLAGS,
  readLinkTarget,
} from './fingerprint-dir-sync';

/** One second after the epoch: an mtime no freshly written file has. */
const PAST_MTIME_MS = 1_000;

/** Symlinks need a privilege on Windows, and FIFOs do not exist there. */
const IS_WINDOWS = process.platform === 'win32';

/** `chmod` cannot take read access from root, or from anyone on Windows. */
const CAN_REVOKE_READ =
  !IS_WINDOWS && typeof process.getuid === 'function' && process.getuid() !== 0;

/** `---------`: a file no one may read. */
const NO_ACCESS_MODE = 0o000;

// Plant the same two-file tree under a fresh root each time it is called.
function build(root: string): void {
  mkdirSync(path.join(root, 'nested'), { recursive: true });
  writeFileSync(path.join(root, 'a.txt'), 'alpha');
  writeFileSync(path.join(root, 'nested', 'b.txt'), 'beta');
}

function sha256Of(text: string): string {
  return createHash('sha256').update(text).digest('hex');
}

describe('fingerprintDirSync', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'fingerprint-'));
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it("returns '' for a missing directory", () => {
    expect(fingerprintDirSync(path.join(directory, 'nope'))).toBe('');
  });

  it('returns a stable, non-empty hash for an existing empty directory', () => {
    const empty1 = path.join(directory, 'e1');
    const empty2 = path.join(directory, 'e2');
    mkdirSync(empty1);
    mkdirSync(empty2);
    const hash = fingerprintDirSync(empty1);
    expect(hash).not.toBe('');
    expect(hash).toBe(fingerprintDirSync(empty2));
  });

  it('throws when the path exists but is not a directory', () => {
    const file = path.join(directory, 'file');
    writeFileSync(file, 'x');
    expect(() => fingerprintDirSync(file)).toThrow(/not a directory/u);
  });

  it('is deterministic and order-independent across identical trees', () => {
    const t1 = path.join(directory, 't1');
    const t2 = path.join(directory, 't2');
    build(t1);
    build(t2);
    const hash = fingerprintDirSync(t1, { key: 'content' });
    expect(hash).toBe(fingerprintDirSync(t1, { key: 'content' })); // stable
    expect(hash).toBe(fingerprintDirSync(t2, { key: 'content' })); // path + content, not listing order
  });

  it('content mode tracks bytes and ignores mtime', () => {
    const t = path.join(directory, 't');
    build(t);
    const before = fingerprintDirSync(t, { key: 'content' });
    utimesSync(path.join(t, 'a.txt'), new Date(0), new Date(0)); // touch mtime only
    expect(fingerprintDirSync(t, { key: 'content' })).toBe(before);
    writeFileSync(path.join(t, 'a.txt'), 'ALPHA'); // change bytes
    expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(before);
  });

  it('mtime mode tracks the modification time', () => {
    const t = path.join(directory, 't');
    build(t);
    const before = fingerprintDirSync(t); // default: mtime
    const past = new Date(PAST_MTIME_MS);
    utimesSync(path.join(t, 'a.txt'), past, past);
    expect(fingerprintDirSync(t)).not.toBe(before);
  });

  it('reflects added and removed files', () => {
    const t = path.join(directory, 't');
    build(t);
    const base = fingerprintDirSync(t, { key: 'content' });
    writeFileSync(path.join(t, 'nested', 'c.txt'), 'gamma');
    expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(base);
    rmSync(path.join(t, 'nested', 'c.txt'));
    expect(fingerprintDirSync(t, { key: 'content' })).toBe(base); // back to the original tree
  });

  it('honors the algorithm option', () => {
    const t = path.join(directory, 't');
    build(t);
    const sha256 = fingerprintDirSync(t, { key: 'content' });
    const sha512 = fingerprintDirSync(t, {
      algorithm: 'sha512',
      key: 'content',
    });
    expect(sha512).not.toBe(sha256);
    expect(sha512.length).toBeGreaterThan(sha256.length); // 128 vs 64 hex chars
  });

  it.skipIf(IS_WINDOWS)('skips a FIFO in the tree, without opening it', () => {
    const t = path.join(directory, 't');
    build(t);
    const before = fingerprintDirSync(t, { key: 'content' });
    execFileSync('mkfifo', [path.join(t, 'pipe')]);
    expect(fingerprintDirSync(t, { key: 'content' })).toBe(before);
  });

  it.skipIf(IS_WINDOWS)(
    'records a symlink by its target, without following it',
    () => {
      const t = path.join(directory, 't');
      build(t);
      symlinkSync('a.txt', path.join(t, 'link'));
      const before = fingerprintDirSync(t, { key: 'content' });
      rmSync(path.join(t, 'link'));
      symlinkSync('nested/b.txt', path.join(t, 'link')); // same name, different target
      expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(before);
    },
  );
});

// The walk classifies an entry with lstat and reads it afterward. These tests
// take the lstat, change what the path names, and only then read: the race,
// with its timing fixed.
describe('digestFile', () => {
  let directory: string;
  let file: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'digest-file-'));
    file = path.join(directory, 'file.txt');
    writeFileSync(file, 'inside');
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it('hashes the file the lstat classified', () => {
    expect(digestFile(file, lstatSync(file), 'sha256')).toBe(
      sha256Of('inside'),
    );
  });

  it.skipIf(IS_WINDOWS)(
    'skips a symlink put in its place, without following it',
    () => {
      const outside = path.join(directory, 'outside.txt');
      writeFileSync(outside, 'outside');
      const classified = lstatSync(file);
      rmSync(file);
      symlinkSync(outside, file);
      expect(digestFile(file, classified, 'sha256')).toBeUndefined();
    },
  );

  it.skipIf(IS_WINDOWS)(
    'skips a FIFO put in its place, without reading it',
    () => {
      // The FIFO is made under a name of its own and held open for writing
      // before the lstat. While this test holds it, no open of it waits for
      // a writer, so a regression fails here rather than hanging the run;
      // the flag that keeps the open from waiting is checked below. Opening
      // it before the lstat also keeps the test from opening a path it has
      // checked, the pattern CodeQL's js/file-system-race reports.
      const fifo = path.join(directory, 'fifo');
      execFileSync('mkfifo', [fifo]);
      const writer = openSync(fifo, constants.O_RDWR);
      try {
        const classified = lstatSync(file);
        renameSync(fifo, file);
        expect(digestFile(file, classified, 'sha256')).toBeUndefined();
      } finally {
        closeSync(writer);
      }
    },
  );

  it('skips another file renamed over it', () => {
    const other = path.join(directory, 'other.txt');
    writeFileSync(other, 'other');
    const classified = lstatSync(file);
    renameSync(other, file);
    expect(digestFile(file, classified, 'sha256')).toBeUndefined();
  });

  it('skips a file removed after the lstat', () => {
    const classified = lstatSync(file);
    rmSync(file);
    expect(digestFile(file, classified, 'sha256')).toBeUndefined();
  });

  it.skipIf(!CAN_REVOKE_READ)(
    'throws when the file the lstat classified cannot be read',
    () => {
      const classified = lstatSync(file);
      chmodSync(file, NO_ACCESS_MODE);
      expect(() => digestFile(file, classified, 'sha256')).toThrow(/EACCES/u);
    },
  );

  it.skipIf(IS_WINDOWS)(
    'opens without following a symlink, waiting on a FIFO, or taking a terminal',
    () => {
      expect(READ_FLAGS).toBe(
        constants.O_RDONLY |
          constants.O_NOCTTY |
          constants.O_NOFOLLOW |
          constants.O_NONBLOCK,
      );
    },
  );
});

describe.skipIf(IS_WINDOWS)('readLinkTarget', () => {
  let directory: string;
  let link: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'read-link-target-'));
    link = path.join(directory, 'link');
    symlinkSync('target.txt', link);
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it("reads the symlink's target", () => {
    expect(readLinkTarget(link)).toBe('target.txt');
  });

  it('skips a file put in its place', () => {
    rmSync(link);
    writeFileSync(link, 'not a link');
    expect(readLinkTarget(link)).toBeUndefined();
  });

  it('skips a symlink removed after the lstat', () => {
    rmSync(link);
    expect(readLinkTarget(link)).toBeUndefined();
  });
});
