import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fingerprintDirSync } from './fingerprint-dir-sync';

/** One second after the epoch: an mtime no freshly written file has. */
const PAST_MTIME_MS = 1_000;

describe('fingerprintDirSync', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'fingerprint-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  // Plant the same two-file tree under a fresh root each time it is called.
  function build(root: string): void {
    mkdirSync(join(root, 'nested'), { recursive: true });
    writeFileSync(join(root, 'a.txt'), 'alpha');
    writeFileSync(join(root, 'nested', 'b.txt'), 'beta');
  }

  it("returns '' for a missing directory", () => {
    expect(fingerprintDirSync(join(dir, 'nope'))).toBe('');
  });

  it('returns a stable, non-empty hash for an existing empty directory', () => {
    const empty1 = join(dir, 'e1');
    const empty2 = join(dir, 'e2');
    mkdirSync(empty1);
    mkdirSync(empty2);
    const hash = fingerprintDirSync(empty1);
    expect(hash).not.toBe('');
    expect(hash).toBe(fingerprintDirSync(empty2));
  });

  it('throws when the path exists but is not a directory', () => {
    const file = join(dir, 'file');
    writeFileSync(file, 'x');
    expect(() => fingerprintDirSync(file)).toThrow(/not a directory/u);
  });

  it('is deterministic and order-independent across identical trees', () => {
    const t1 = join(dir, 't1');
    const t2 = join(dir, 't2');
    build(t1);
    build(t2);
    const hash = fingerprintDirSync(t1, { key: 'content' });
    expect(hash).toBe(fingerprintDirSync(t1, { key: 'content' })); // stable
    expect(hash).toBe(fingerprintDirSync(t2, { key: 'content' })); // path + content, not listing order
  });

  it('content mode tracks bytes and ignores mtime', () => {
    const t = join(dir, 't');
    build(t);
    const before = fingerprintDirSync(t, { key: 'content' });
    utimesSync(join(t, 'a.txt'), new Date(0), new Date(0)); // touch mtime only
    expect(fingerprintDirSync(t, { key: 'content' })).toBe(before);
    writeFileSync(join(t, 'a.txt'), 'ALPHA'); // change bytes
    expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(before);
  });

  it('mtime mode tracks the modification time', () => {
    const t = join(dir, 't');
    build(t);
    const before = fingerprintDirSync(t); // default: mtime
    const past = new Date(PAST_MTIME_MS);
    utimesSync(join(t, 'a.txt'), past, past);
    expect(fingerprintDirSync(t)).not.toBe(before);
  });

  it('reflects added and removed files', () => {
    const t = join(dir, 't');
    build(t);
    const base = fingerprintDirSync(t, { key: 'content' });
    writeFileSync(join(t, 'nested', 'c.txt'), 'gamma');
    expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(base);
    rmSync(join(t, 'nested', 'c.txt'));
    expect(fingerprintDirSync(t, { key: 'content' })).toBe(base); // back to the original tree
  });

  it('honors the algorithm option', () => {
    const t = join(dir, 't');
    build(t);
    const sha256 = fingerprintDirSync(t, { key: 'content' });
    const sha512 = fingerprintDirSync(t, {
      key: 'content',
      algorithm: 'sha512',
    });
    expect(sha512).not.toBe(sha256);
    expect(sha512.length).toBeGreaterThan(sha256.length); // 128 vs 64 hex chars
  });

  it.skipIf(process.platform === 'win32')(
    'records a symlink by its target, without following it',
    () => {
      const t = join(dir, 't');
      build(t);
      symlinkSync('a.txt', join(t, 'link'));
      const before = fingerprintDirSync(t, { key: 'content' });
      rmSync(join(t, 'link'));
      symlinkSync('nested/b.txt', join(t, 'link')); // same name, different target
      expect(fingerprintDirSync(t, { key: 'content' })).not.toBe(before);
    },
  );
});
