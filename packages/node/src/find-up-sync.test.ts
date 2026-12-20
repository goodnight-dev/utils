import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { findUpSync } from './find-up-sync';

describe('findUpSync', () => {
  let root: string;

  beforeEach(() => {
    // A disposable tree: <root>/a/b/c, with markers planted at known depths.
    root = mkdtempSync(path.join(tmpdir(), 'find-up-sync-'));
    mkdirSync(path.join(root, 'a', 'b', 'c'), { recursive: true });
    writeFileSync(path.join(root, 'marker.txt'), 'root'); // file at the top
    mkdirSync(path.join(root, 'a', 'config')); // directory two levels up
    writeFileSync(path.join(root, 'a', 'b', 'local.json'), '{}'); // file one level up
  });

  afterEach(() => {
    rmSync(root, { force: true, recursive: true });
  });

  it('returns the absolute path to a matching entry in an ancestor', () => {
    const start = path.join(root, 'a', 'b', 'c');
    expect(findUpSync('marker.txt', { cwd: start })).toBe(
      path.join(root, 'marker.txt'),
    );
  });

  it('returns the entry itself, not the directory that holds it', () => {
    const start = path.join(root, 'a', 'b', 'c');
    const found = findUpSync('local.json', { cwd: start });
    expect(found).toBe(path.join(root, 'a', 'b', 'local.json'));
    expect(found).not.toBe(path.join(root, 'a', 'b'));
  });

  it('finds a match in the starting directory itself', () => {
    const start = path.join(root, 'a', 'b');
    expect(findUpSync('local.json', { cwd: start })).toBe(
      path.join(root, 'a', 'b', 'local.json'),
    );
  });

  it('returns undefined when no ancestor up to stopAt contains the name', () => {
    const start = path.join(root, 'a', 'b', 'c');
    expect(
      findUpSync('does-not-exist', { cwd: start, stopAt: root }),
    ).toBeUndefined();
  });

  it("type:'dir' matches a directory and ignores a file of the same name", () => {
    const start = path.join(root, 'a', 'b', 'c');
    expect(findUpSync('config', { cwd: start, type: 'dir' })).toBe(
      path.join(root, 'a', 'config'),
    );
    expect(
      findUpSync('marker.txt', { cwd: start, stopAt: root, type: 'dir' }),
    ).toBeUndefined();
  });

  it("type:'file' matches a file and ignores a directory of the same name", () => {
    const start = path.join(root, 'a', 'b', 'c');
    expect(findUpSync('marker.txt', { cwd: start, type: 'file' })).toBe(
      path.join(root, 'marker.txt'),
    );
    expect(
      findUpSync('config', { cwd: start, stopAt: root, type: 'file' }),
    ).toBeUndefined();
  });

  it('matches the first of several names found in the nearest ancestor', () => {
    const start = path.join(root, 'a', 'b', 'c');
    // <root>/a/b holds local.json; <root> holds marker.txt. The nearest
    // ancestor with any of the names is <root>/a/b, so local.json wins.
    expect(findUpSync(['marker.txt', 'local.json'], { cwd: start })).toBe(
      path.join(root, 'a', 'b', 'local.json'),
    );
  });

  it('tries names in order within a single directory', () => {
    const directory = path.join(root, 'a', 'b');
    writeFileSync(path.join(directory, 'first'), '');
    writeFileSync(path.join(directory, 'second'), '');
    expect(findUpSync(['first', 'second'], { cwd: directory })).toBe(
      path.join(directory, 'first'),
    );
    expect(findUpSync(['second', 'first'], { cwd: directory })).toBe(
      path.join(directory, 'second'),
    );
  });

  it('stops at stopAt inclusively', () => {
    const start = path.join(root, 'a', 'b', 'c');
    // marker.txt lives at <root>; stopping at <root>/a must not reach it.
    expect(
      findUpSync('marker.txt', { cwd: start, stopAt: path.join(root, 'a') }),
    ).toBeUndefined();
    // Stopping at <root>, where the marker lives, still finds it (inclusive).
    expect(findUpSync('marker.txt', { cwd: start, stopAt: root })).toBe(
      path.join(root, 'marker.txt'),
    );
  });

  it('starts from the working directory when no cwd is given', () => {
    vi.spyOn(process, 'cwd').mockReturnValue(path.join(root, 'a', 'b', 'c'));
    expect(findUpSync('local.json', { stopAt: root })).toBe(
      path.join(root, 'a', 'b', 'local.json'),
    );
  });

  it.skipIf(process.platform === 'win32')(
    'treats an entry it cannot stat, such as a symlink loop, as absent',
    () => {
      const start = path.join(root, 'a', 'b', 'c');
      // A link to itself: stat follows it and fails with ELOOP, so the walk
      // keeps climbing to the marker of the same name at the top.
      symlinkSync('marker.txt', path.join(root, 'a', 'b', 'marker.txt'));
      expect(findUpSync('marker.txt', { cwd: start })).toBe(
        path.join(root, 'marker.txt'),
      );
    },
  );

  it.skipIf(process.platform === 'win32')(
    'follows a symlink when resolving the entry type',
    () => {
      const start = path.join(root, 'a', 'b', 'c');
      symlinkSync(
        path.join(root, 'a', 'config'),
        path.join(root, 'a', 'b', 'link-to-config'),
      );
      // The link resolves to a directory, so type:'dir' accepts it.
      expect(findUpSync('link-to-config', { cwd: start, type: 'dir' })).toBe(
        path.join(root, 'a', 'b', 'link-to-config'),
      );
    },
  );
});
