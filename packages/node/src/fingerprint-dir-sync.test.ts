// eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// eslint-disable-next-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync)
import { fingerprintDirSync } from './fingerprint-dir-sync';

/** One second after the epoch: an mtime no freshly written file has. */
const PAST_MTIME_MS = 1_000;

// Plant the same two-file tree under a fresh root each time it is called.
function build(root: string): void {
  mkdirSync(path.join(root, 'nested'), { recursive: true });
  writeFileSync(path.join(root, 'a.txt'), 'alpha');
  writeFileSync(path.join(root, 'nested', 'b.txt'), 'beta');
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

  it.skipIf(process.platform === 'win32')(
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
