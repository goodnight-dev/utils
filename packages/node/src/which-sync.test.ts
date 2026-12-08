import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { EXECUTABLE_MODE, NON_EXECUTABLE_MODE } from './node.fixtures';
import { whichSync } from './which-sync';

const isWindows = process.platform === 'win32';

describe('whichSync', () => {
  let directory: string;

  beforeEach(() => {
    directory = mkdtempSync(path.join(tmpdir(), 'which-sync-'));
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  function writeExecutable(name: string): string {
    const file = path.join(directory, name);
    writeFileSync(file, '#!/bin/sh\n');
    chmodSync(file, EXECUTABLE_MODE);
    return file;
  }

  it('finds an executable on the provided path', () => {
    const tool = writeExecutable('mytool');
    expect(whichSync('mytool', { path: directory })).toBe(tool);
  });

  it('returns undefined when the command is not on the path', () => {
    expect(whichSync('nonexistent-tool', { path: directory })).toBeUndefined();
  });

  it.skipIf(isWindows)('ignores a non-executable file (POSIX exec bit)', () => {
    const file = path.join(directory, 'notexec');
    writeFileSync(file, 'data');
    chmodSync(file, NON_EXECUTABLE_MODE);
    expect(whichSync('notexec', { path: directory })).toBeUndefined();
  });

  it('ignores a directory that shares the command name', () => {
    mkdirSync(path.join(directory, 'adir'));
    expect(whichSync('adir', { path: directory })).toBeUndefined();
  });

  it('searches the path entries in order', () => {
    const secondDirectory = mkdtempSync(path.join(tmpdir(), 'which-sync-2-'));
    try {
      writeFileSync(path.join(secondDirectory, 'dup'), '#!/bin/sh\n');
      chmodSync(path.join(secondDirectory, 'dup'), EXECUTABLE_MODE);
      const first = writeExecutable('dup');
      expect(
        whichSync('dup', {
          path: [directory, secondDirectory].join(path.delimiter),
        }),
      ).toBe(first);
    } finally {
      rmSync(secondDirectory, { force: true, recursive: true });
    }
  });

  it('resolves a command containing a path separator directly', () => {
    const tool = writeExecutable('direct');
    expect(whichSync(path.join(directory, 'direct'))).toBe(tool);
    expect(whichSync('./direct', { cwd: directory })).toBe(tool);
  });
});
