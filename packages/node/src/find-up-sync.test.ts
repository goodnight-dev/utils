import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { findUpSync } from './find-up-sync';

describe('findUpSync', () => {
  let root: string;

  beforeEach(() => {
    // A disposable tree: <root>/a/b/c, with markers planted at known depths.
    root = mkdtempSync(join(tmpdir(), 'find-up-sync-'));
    mkdirSync(join(root, 'a', 'b', 'c'), { recursive: true });
    writeFileSync(join(root, 'marker.txt'), 'root'); // file at the top
    mkdirSync(join(root, 'a', 'config')); // directory two levels up
    writeFileSync(join(root, 'a', 'b', 'local.json'), '{}'); // file one level up
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('returns the absolute path to a matching entry in an ancestor', () => {
    const start = join(root, 'a', 'b', 'c');
    expect(findUpSync('marker.txt', { cwd: start })).toBe(
      join(root, 'marker.txt'),
    );
  });

  it('returns the entry itself, not the directory that holds it', () => {
    const start = join(root, 'a', 'b', 'c');
    const found = findUpSync('local.json', { cwd: start });
    expect(found).toBe(join(root, 'a', 'b', 'local.json'));
    expect(found).not.toBe(join(root, 'a', 'b'));
  });

  it('finds a match in the starting directory itself', () => {
    const start = join(root, 'a', 'b');
    expect(findUpSync('local.json', { cwd: start })).toBe(
      join(root, 'a', 'b', 'local.json'),
    );
  });

  it('returns undefined when no ancestor up to stopAt contains the name', () => {
    const start = join(root, 'a', 'b', 'c');
    expect(
      findUpSync('does-not-exist', { cwd: start, stopAt: root }),
    ).toBeUndefined();
  });

  it("type:'dir' matches a directory and ignores a file of the same name", () => {
    const start = join(root, 'a', 'b', 'c');
    expect(findUpSync('config', { cwd: start, type: 'dir' })).toBe(
      join(root, 'a', 'config'),
    );
    expect(
      findUpSync('marker.txt', { cwd: start, type: 'dir', stopAt: root }),
    ).toBeUndefined();
  });

  it("type:'file' matches a file and ignores a directory of the same name", () => {
    const start = join(root, 'a', 'b', 'c');
    expect(findUpSync('marker.txt', { cwd: start, type: 'file' })).toBe(
      join(root, 'marker.txt'),
    );
    expect(
      findUpSync('config', { cwd: start, type: 'file', stopAt: root }),
    ).toBeUndefined();
  });

  it('matches the first of several names found in the nearest ancestor', () => {
    const start = join(root, 'a', 'b', 'c');
    // <root>/a/b holds local.json; <root> holds marker.txt. The nearest
    // ancestor with any of the names is <root>/a/b, so local.json wins.
    expect(findUpSync(['marker.txt', 'local.json'], { cwd: start })).toBe(
      join(root, 'a', 'b', 'local.json'),
    );
  });

  it('tries names in order within a single directory', () => {
    const dir = join(root, 'a', 'b');
    writeFileSync(join(dir, 'first'), '');
    writeFileSync(join(dir, 'second'), '');
    expect(findUpSync(['first', 'second'], { cwd: dir })).toBe(
      join(dir, 'first'),
    );
    expect(findUpSync(['second', 'first'], { cwd: dir })).toBe(
      join(dir, 'second'),
    );
  });

  it('stops at stopAt inclusively', () => {
    const start = join(root, 'a', 'b', 'c');
    // marker.txt lives at <root>; stopping at <root>/a must not reach it.
    expect(
      findUpSync('marker.txt', { cwd: start, stopAt: join(root, 'a') }),
    ).toBeUndefined();
    // Stopping at <root>, where the marker lives, still finds it (inclusive).
    expect(findUpSync('marker.txt', { cwd: start, stopAt: root })).toBe(
      join(root, 'marker.txt'),
    );
  });

  it.skipIf(process.platform === 'win32')(
    'follows a symlink when resolving the entry type',
    () => {
      const start = join(root, 'a', 'b', 'c');
      symlinkSync(
        join(root, 'a', 'config'),
        join(root, 'a', 'b', 'link-to-config'),
      );
      // The link resolves to a directory, so type:'dir' accepts it.
      expect(findUpSync('link-to-config', { cwd: start, type: 'dir' })).toBe(
        join(root, 'a', 'b', 'link-to-config'),
      );
    },
  );
});
