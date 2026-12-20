import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { EXECUTABLE_MODE, NON_EXECUTABLE_MODE } from './node.fixtures';
import { whichSync } from './which-sync';

const isWindows = process.platform === 'win32';

/**
 * A copy of `whichSync` loaded as Windows loads it. The module reads the
 * platform once, when it loads, so `process.platform` reads `'win32'` only
 * while a fresh copy loads, and the path module stays POSIX's: these tests
 * check the Windows lookup rules, not Windows paths.
 */
async function loadWindowsWhichSync(): Promise<typeof whichSync> {
  const platform = Object.getOwnPropertyDescriptor(process, 'platform');
  Object.defineProperty(process, 'platform', { ...platform, value: 'win32' });
  vi.resetModules();
  try {
    const { whichSync: loaded } = await import('./which-sync');
    return loaded;
  } finally {
    if (platform !== undefined) {
      Object.defineProperty(process, 'platform', platform);
    }
  }
}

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

  it('searches the PATH environment variable when no path is given', () => {
    const tool = writeExecutable('envtool');
    vi.stubEnv('PATH', directory);
    expect(whichSync('envtool')).toBe(tool);
  });

  it('finds nothing when no path is given and PATH is unset', () => {
    writeExecutable('envtool');
    vi.stubEnv('PATH', undefined);
    expect(whichSync('envtool')).toBeUndefined();
  });

  it('skips an empty path entry rather than searching the working directory', () => {
    writeExecutable('mytool');
    vi.spyOn(process, 'cwd').mockReturnValue(directory);
    expect(whichSync('mytool', { path: path.delimiter })).toBeUndefined();
  });

  it.skipIf(isWindows)(
    'treats a candidate it cannot stat, such as a symlink loop, as absent',
    () => {
      // A link to itself: stat follows it and fails with ELOOP.
      symlinkSync('loop', path.join(directory, 'loop'));
      expect(whichSync('loop', { path: directory })).toBeUndefined();
    },
  );
});

describe('whichSync on Windows', () => {
  let directory: string;
  let windowsWhichSync: typeof whichSync;

  beforeEach(async () => {
    directory = mkdtempSync(path.join(tmpdir(), 'which-sync-windows-'));
    windowsWhichSync = await loadWindowsWhichSync();
  });

  afterEach(() => {
    rmSync(directory, { force: true, recursive: true });
  });

  // A file Windows would run: its extension decides, not an execute bit.
  function writeProgram(name: string): string {
    const file = path.join(directory, name);
    writeFileSync(file, '');
    chmodSync(file, NON_EXECUTABLE_MODE);
    return file;
  }

  it('resolves a name that already carries an extension as given', () => {
    const tool = writeProgram('tool.EXE');
    expect(
      windowsWhichSync('tool.EXE', { path: directory, pathExt: '.EXE' }),
    ).toBe(tool);
  });

  it('tries each extension in pathExt, in order', () => {
    writeProgram('tool.CMD');
    const batch = writeProgram('tool.BAT');
    expect(
      windowsWhichSync('tool', { path: directory, pathExt: '.EXE;.BAT;.CMD' }),
    ).toBe(batch);
  });

  it('reads PATHEXT when no pathExt is given', () => {
    const tool = writeProgram('tool.CMD');
    vi.stubEnv('PATHEXT', '.CMD');
    expect(windowsWhichSync('tool', { path: directory })).toBe(tool);
  });

  it("falls back to Windows' default extensions when PATHEXT is unset", () => {
    const tool = writeProgram('tool.BAT');
    vi.stubEnv('PATHEXT', undefined);
    expect(windowsWhichSync('tool', { path: directory })).toBe(tool);
  });

  it.skipIf(isWindows)(
    'resolves a command with a backslash directly, without searching the path',
    () => {
      // POSIX allows a backslash in a file name, so the path holds a file
      // named as the command. POSIX's lookup finds it there; Windows' reads
      // the backslash as a separator and looks under the working directory.
      writeExecutable('bin\\tool');
      const elsewhere = mkdtempSync(path.join(tmpdir(), 'which-sync-cwd-'));
      try {
        expect(whichSync('bin\\tool', { path: directory })).toBeDefined();
        expect(
          windowsWhichSync('bin\\tool', { cwd: elsewhere, path: directory }),
        ).toBeUndefined();
      } finally {
        rmSync(elsewhere, { force: true, recursive: true });
      }
    },
  );

  function writeExecutable(name: string): void {
    chmodSync(writeProgram(name), EXECUTABLE_MODE);
  }
});
