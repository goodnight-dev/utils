import type { Stats } from 'node:fs';

import { statSync } from 'node:fs';
import { dirname, join, parse, resolve } from 'node:path';

/** Options for {@link findUpSync}. */
export interface FindUpOptions {
  /**
   * Directory to start the upward walk from, resolved against the process
   * working directory. Defaults to `process.cwd()`.
   */
  readonly cwd?: string;
  /**
   * Directory at which to stop, inclusive: once it has been checked without a
   * match the walk gives up and returns `undefined` rather than climbing past
   * it. Resolved against the process working directory. Defaults to the
   * filesystem root.
   */
  readonly stopAt?: string;
  /** Which kind of entry counts as a match. Defaults to `'any'`. */
  readonly type?: FindUpType;
}

/**
 * Which kind of entry counts as a match for {@link findUpSync}:
 *
 * - `'any'` — any entry that exists under the name, whatever its kind.
 * - `'dir'` — only a directory.
 * - `'file'` — only a regular file.
 */
export type FindUpType = 'any' | 'dir' | 'file';

/**
 * Walk upward from a starting directory to the nearest ancestor that contains
 * an entry named `name`, and return the absolute path to that entry. The walk
 * stops at the filesystem root, or at `options.stopAt`; if nothing matches
 * along the way the result is `undefined`.
 *
 * Pass several names to match the first ancestor that contains *any* of them —
 * useful for "the nearest lockfile", where more than one filename is
 * acceptable. Within a single directory the names are tried in order, so an
 * earlier name wins a tie.
 *
 * The result is the matched entry itself, not the directory that holds it, so
 * it can be read straight away. When the containing directory is what you want
 * — a repo root located by a marker file, say — take its `dirname`:
 *
 * ```ts
 * import { dirname } from 'node:path';
 * const marker = findUpSync('pnpm-workspace.yaml');
 * const repoRoot = marker === undefined ? undefined : dirname(marker);
 * ```
 *
 * This is a **synchronous** call: it blocks on `fs.statSync` while it climbs.
 * That suits startup and build-time lookups (resolving config, finding a repo
 * root); prefer an asynchronous approach on a server's hot request path.
 *
 * @param name - An entry name to look for, or several names any of which is an
 * acceptable match.
 * @param options - {@link FindUpOptions} controlling where the walk starts
 * (`cwd`), which kind of entry counts (`type`), and where it stops (`stopAt`).
 * @returns The absolute path to the matched entry, or `undefined` if no
 * directory from the start up to the root (or `stopAt`) contains a match.
 *
 * @example
 * ```ts
 * // The nearest package.json at or above the current directory:
 * findUpSync('package.json') // => '/home/me/project/package.json' | undefined
 *
 * // The nearest lockfile, whichever tool produced it:
 * findUpSync(['pnpm-lock.yaml', 'package-lock.json', 'yarn.lock'])
 *
 * // Only a directory named '.git', starting from a given path:
 * findUpSync('.git', { type: 'dir', cwd: '/home/me/project/src' })
 * ```
 */
export function findUpSync(
  name: readonly string[] | string,
  options: FindUpOptions = {},
): string | undefined {
  const names = typeof name === 'string' ? [name] : name;
  const type = options.type ?? 'any';
  const stopAt =
    options.stopAt === undefined ? undefined : resolve(options.stopAt);

  let directory = resolve(options.cwd ?? process.cwd());
  const { root } = parse(directory);

  for (;;) {
    const entry = findInDirectory(directory, names, type);
    if (entry !== undefined) {
      return entry;
    }

    if (directory === root || directory === stopAt) {
      return undefined;
    }
    directory = dirname(directory);
  }
}

function findInDirectory(
  directory: string,
  names: readonly string[],
  type: FindUpType,
): string | undefined {
  for (const candidate of names) {
    // One `statSync` per candidate — with ENOENT resolved to `undefined`
    // rather than thrown — is the cheapest probe: it asks the one question
    // that matters (is there an entry here under this name, of the right
    // kind?) with a single syscall and no exception on the common miss.
    // Listing the directory with `readdirSync` to scan for the name would
    // enumerate every sibling before it could answer, and could not stop at
    // the first matching name.
    const entry = join(directory, candidate);
    const stats = statOrUndefined(entry);
    if (stats !== undefined && matchesType(stats, type)) {
      return entry;
    }
  }
  return undefined;
}

function matchesType(stats: Stats, type: FindUpType): boolean {
  if (type === 'any') {
    return true;
  }
  if (type === 'dir') {
    return stats.isDirectory();
  }
  return stats.isFile();
}

function statOrUndefined(path: string): Stats | undefined {
  try {
    return statSync(path, { throwIfNoEntry: false });
  } catch {
    // An entry we cannot stat (a permission error, a symlink loop) is not a
    // usable match; treat it as absent and keep climbing.
    return undefined;
  }
}
