import type { WhichOptions } from './which-sync';

import { whichSync } from './which-sync';

/**
 * Pick the command to actually run from a preference list: return the first of
 * `[command, ...fallbacks]` that resolves on `PATH`, or `command` unchanged if
 * none of them do.
 *
 * It returns a command *name* to spawn, not a resolved path — the point is to
 * choose between interchangeable names (the classic case being `python` with a
 * `python3` fallback). Returning the original `command` when nothing is found,
 * rather than `undefined`, lets the caller spawn it anyway and surface the real
 * "not found" error from the attempt.
 *
 * Synchronous: it resolves each candidate with {@link whichSync}.
 *
 * @param command - The preferred command name.
 * @param fallbacks - Names to try, in order, when `command` is not on `PATH`.
 * @param options - {@link WhichOptions}, forwarded to {@link whichSync} (search
 * a specific `path`, etc.).
 * @returns The first name found on `PATH`, else `command` unchanged.
 *
 * @example
 * ```ts
 * const python = preferCommandSync('python', ['python3']);
 * await runProcess(python, ['script.py']);
 * ```
 */
export function preferCommandSync(
  command: string,
  // eslint-disable-next-line unicorn/prefer-options-parameter -- mirrors child_process.spawn(command, args, options)
  fallbacks: readonly string[] = [],
  options: WhichOptions = {},
): string {
  for (const candidate of [command, ...fallbacks]) {
    if (whichSync(candidate, options) !== undefined) {
      return candidate;
    }
  }
  return command;
}
