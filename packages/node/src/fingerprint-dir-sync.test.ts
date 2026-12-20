// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import type { Stats } from 'node:fs';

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
  readlinkSync,
  renameSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type * as fingerprintModule from './fingerprint-dir-sync';

import {
  compareByPath,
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

// An entry of the walk's list, as `compareByPath` reads it.
function entryAt(entryPath: string): Parameters<typeof compareByPath>[0] {
  return { kind: 'file', path: entryPath, value: '' };
}

// The error Node raises with `code`, thrown by a stand-in filesystem.
function failure(code: string, file: string): Error {
  return Object.assign(new Error(`${code}: simulated, ${file}`), { code });
}

/**
 * A fresh copy of the module, with `builtin` replaced by its real exports and
 * `overrides` laid over them: for a tree that changes during the walk, or a
 * platform's path separator, neither of which a test can set up for real.
 */
async function loadWith(
  builtin: string,
  overrides: Readonly<Record<string, unknown>>,
): Promise<typeof fingerprintModule> {
  vi.resetModules();
  vi.doMock(builtin, async (importOriginal) => ({
    ...(await importOriginal<Record<string, unknown>>()),
    ...overrides,
  }));
  try {
    return await import('./fingerprint-dir-sync');
  } finally {
    vi.doUnmock(builtin);
  }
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
    "returns '' for a path it cannot stat, such as a symlink loop",
    () => {
      const loop = path.join(directory, 'loop');
      symlinkSync('loop', loop); // a link to itself: stat fails with ELOOP
      expect(fingerprintDirSync(loop)).toBe('');
    },
  );

  it.skipIf(IS_WINDOWS)(
    'records a symlink by its own mtime under the mtime key, never its target',
    () => {
      const t = path.join(directory, 't');
      build(t);
      const outside = path.join(directory, 'outside.txt');
      writeFileSync(outside, 'outside');
      symlinkSync(outside, path.join(t, 'link'));
      const before = fingerprintDirSync(t);
      const past = new Date(PAST_MTIME_MS);
      utimesSync(outside, past, past); // the target's mtime, not the link's
      expect(fingerprintDirSync(t)).toBe(before);
    },
  );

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

// The walk lists a directory, classifies each entry with lstat, and reads it
// afterward. These tests load the module over a filesystem that fails one
// entry's lstat or readlink, as when the entry is removed or replaced in
// between: the race, with its timing fixed.
describe('fingerprintDirSync while the tree changes', () => {
  let directory: string;
  let expected: string;
  let tree: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'fingerprint-race-'));
    expected = path.join(directory, 'expected');
    tree = path.join(directory, 'tree');
    build(expected);
    build(tree);
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  it('skips an entry removed between the listing and its lstat', async () => {
    writeFileSync(path.join(tree, 'gone.txt'), 'gone');
    const { fingerprintDirSync: walk } = await loadWith('node:fs', {
      lstatSync: (file: string): Stats => {
        if (path.basename(file) === 'gone.txt') {
          throw failure('ENOENT', file);
        }
        return lstatSync(file);
      },
    });
    expect(walk(tree, { key: 'content' })).toBe(
      fingerprintDirSync(expected, { key: 'content' }),
    );
  });

  it.skipIf(IS_WINDOWS)(
    'skips a symlink replaced between its lstat and its readlink',
    async () => {
      symlinkSync('a.txt', path.join(tree, 'link'));
      const { fingerprintDirSync: walk } = await loadWith('node:fs', {
        readlinkSync: (file: string): string => {
          if (path.basename(file) === 'link') {
            throw failure('EINVAL', file);
          }
          return readlinkSync(file);
        },
      });
      expect(walk(tree, { key: 'content' })).toBe(
        fingerprintDirSync(expected, { key: 'content' }),
      );
    },
  );
});

// POSIX allows a backslash in a file name, so a file named `nested\b.txt`
// stands in for the path Windows gives `nested/b.txt`, under a copy of the
// module whose path separator is the backslash.
describe.skipIf(IS_WINDOWS)(
  'fingerprintDirSync where the path separator is a backslash',
  () => {
    let directory: string;

    beforeEach(() => {
      directory = mkdtempSync(path.join(tmpdir(), 'fingerprint-separator-'));
    });

    afterEach(() => {
      rmSync(directory, { force: true, recursive: true });
    });

    it('records each path with forward slashes', async () => {
      const windowsTree = path.join(directory, 'windows');
      const posixTree = path.join(directory, 'posix');
      mkdirSync(windowsTree);
      writeFileSync(path.join(windowsTree, 'a.txt'), 'alpha');
      writeFileSync(path.join(windowsTree, 'nested\\b.txt'), 'beta');
      build(posixTree);
      const { fingerprintDirSync: windowsFingerprint } = await loadWith(
        'node:path',
        { default: { ...path, sep: '\\' }, sep: '\\' },
      );
      expect(windowsFingerprint(windowsTree, { key: 'content' })).toBe(
        fingerprintDirSync(posixTree, { key: 'content' }),
      );
      expect(fingerprintDirSync(windowsTree, { key: 'content' })).not.toBe(
        fingerprintDirSync(posixTree, { key: 'content' }),
      );
    });
  },
);

describe('compareByPath', () => {
  it.each([
    ['a.txt', 'b.txt', -1],
    ['b.txt', 'a.txt', 1],
    ['a.txt', 'a.txt', 0],
    ['Z.txt', 'a.txt', -1],
  ] as const)(
    'compares %s with %s as %d, by code unit',
    (left, right, order) => {
      expect(compareByPath(entryAt(left), entryAt(right))).toBe(order);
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
