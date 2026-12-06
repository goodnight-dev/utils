import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXECUTABLE_MODE, NON_EXECUTABLE_MODE } from './node.fixtures';
import { whichSync } from './which-sync';

const isWindows = process.platform === 'win32';

describe('whichSync', () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'which-sync-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  function writeExecutable(name: string): string {
    const file = join(dir, name);
    writeFileSync(file, '#!/bin/sh\n');
    chmodSync(file, EXECUTABLE_MODE);
    return file;
  }

  it('finds an executable on the provided path', () => {
    const tool = writeExecutable('mytool');
    expect(whichSync('mytool', { path: dir })).toBe(tool);
  });

  it('returns undefined when the command is not on the path', () => {
    expect(whichSync('nonexistent-tool', { path: dir })).toBeUndefined();
  });

  it.skipIf(isWindows)('ignores a non-executable file (POSIX exec bit)', () => {
    const file = join(dir, 'notexec');
    writeFileSync(file, 'data');
    chmodSync(file, NON_EXECUTABLE_MODE);
    expect(whichSync('notexec', { path: dir })).toBeUndefined();
  });

  it('ignores a directory that shares the command name', () => {
    mkdirSync(join(dir, 'adir'));
    expect(whichSync('adir', { path: dir })).toBeUndefined();
  });

  it('searches the path entries in order', () => {
    const dir2 = mkdtempSync(join(tmpdir(), 'which-sync-2-'));
    try {
      writeFileSync(join(dir2, 'dup'), '#!/bin/sh\n');
      chmodSync(join(dir2, 'dup'), EXECUTABLE_MODE);
      const first = writeExecutable('dup');
      expect(whichSync('dup', { path: [dir, dir2].join(delimiter) })).toBe(
        first,
      );
    } finally {
      rmSync(dir2, { recursive: true, force: true });
    }
  });

  it('resolves a command containing a path separator directly', () => {
    const tool = writeExecutable('direct');
    expect(whichSync(join(dir, 'direct'))).toBe(tool);
    expect(whichSync('./direct', { cwd: dir })).toBe(tool);
  });
});
