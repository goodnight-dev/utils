import { accessSync, constants, statSync } from 'node:fs';
import { delimiter, join, resolve } from 'node:path';

import type { Stats } from 'node:fs';

/** Options for {@link whichSync}. */
export interface WhichOptions {
  /**
   * The `PATH` to search, as the OS-delimited string. Defaults to
   * `process.env.PATH`.
   */
  readonly path?: string;
  /**
   * On Windows, the executable extensions to try, as the `;`-delimited
   * `PATHEXT` string. Defaults to `process.env.PATHEXT` (and to a standard set
   * if that is unset). Ignored off Windows.
   */
  readonly pathExt?: string;
  /**
   * Directory that a command containing a path separator is resolved against.
   * Defaults to `process.cwd()`.
   */
  readonly cwd?: string;
}

const WINDOWS = process.platform === 'win32';
const DEFAULT_PATHEXT = '.COM;.EXE;.BAT;.CMD';

/**
 * Resolve an executable the way the OS would when running `command`: search
 * each directory on `PATH` in order and return the absolute path to the first
 * match, or `undefined` if none is found.
 *
 * A `command` that already contains a path separator (`./build`,
 * `/usr/bin/node`) is treated as a path and resolved directly, not looked up on
 * `PATH` — again matching the shell. On Windows the `PATHEXT` extensions are
 * tried for a bare name (`node` → `node.exe`), and a file counts as executable
 * by its extension; on POSIX the file must have the execute bit set.
 *
 * Synchronous: it blocks on `fs.statSync`/`fs.accessSync` while probing
 * candidates.
 *
 * @param command - The command name to resolve, or a path to an executable.
 * @param options - {@link WhichOptions}: `path`, `pathExt` (Windows), and `cwd`.
 * @returns The absolute path to the executable, or `undefined` if it is not
 * found or not executable.
 *
 * @example
 * ```ts
 * whichSync('git') // => '/usr/bin/git' | undefined
 * whichSync('node', { path: '/opt/custom/bin' })
 * whichSync('./scripts/build.sh') // resolved relative to process.cwd()
 * ```
 */
export function whichSync(
  command: string,
  options: WhichOptions = {},
): string | undefined {
  const extensions = executableExtensions(options);

  // A command that already contains a path separator is resolved directly, the
  // way a shell runs `./build` or `/usr/bin/node` — it is a path, not a name to
  // look up on PATH.
  if (hasPathSeparator(command)) {
    const base = resolve(options.cwd ?? process.cwd(), command);
    return firstExecutable(base, extensions);
  }

  const pathValue = options.path ?? process.env['PATH'] ?? '';
  for (const directory of pathValue.split(delimiter)) {
    if (directory === '') {
      continue;
    }
    const found = firstExecutable(
      join(resolve(directory), command),
      extensions,
    );
    if (found !== undefined) {
      return found;
    }
  }
  return undefined;
}

function hasPathSeparator(command: string): boolean {
  return command.includes('/') || (WINDOWS && command.includes('\\'));
}

function executableExtensions(options: WhichOptions): readonly string[] {
  if (!WINDOWS) {
    return [''];
  }
  const pathExt = options.pathExt ?? process.env['PATHEXT'] ?? DEFAULT_PATHEXT;
  // The empty extension comes first so a name that already carries one
  // (`node.exe`) resolves as given before the PATHEXT variants are tried.
  return ['', ...pathExt.split(';').filter((extension) => extension !== '')];
}

function firstExecutable(
  base: string,
  extensions: readonly string[],
): string | undefined {
  for (const extension of extensions) {
    const candidate = base + extension;
    if (isExecutableFile(candidate)) {
      return candidate;
    }
  }
  return undefined;
}

function isExecutableFile(candidate: string): boolean {
  let stats: Stats | undefined;
  try {
    stats = statSync(candidate, { throwIfNoEntry: false });
  } catch {
    return false;
  }
  if (stats?.isFile() !== true) {
    return false;
  }
  if (WINDOWS) {
    // On Windows executability is decided by the extension (PATHEXT), which was
    // already applied; there is no execute bit to check.
    return true;
  }
  try {
    accessSync(candidate, constants.X_OK);
    return true;
  } catch {
    return false;
  }
}
