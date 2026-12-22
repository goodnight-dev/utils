import type { ChildProcess, SpawnOptions } from 'node:child_process';
import { spawn } from 'node:child_process';
import { format } from 'node:util';

/** Options for {@link runProcess}. */
export interface RunOptions {
  /** Working directory for the child. Defaults to the parent's. */
  readonly cwd?: string;

  /**
   * Environment variables for the child, merged onto `process.env` so the child
   * keeps the parent's `PATH` and the rest. A key set to `undefined` removes
   * that variable from the child's environment. Defaults to inheriting
   * `process.env` unchanged.
   */
  readonly env?: Readonly<Record<string, string | undefined>>;
  /** Data to write to the child's stdin, after which stdin is closed. */
  readonly input?: Buffer | string;

  /**
   * Milliseconds to wait before killing the child with `SIGKILL` and resolving
   * with `timedOut: true`. Omit for no timeout.
   */
  readonly timeoutMs?: number;
}

/** The result of {@link runProcess}. It always resolves — it never rejects. */
// eslint-disable-next-line functional/type-declaration-immutability -- `stderr` and `stdout` are Buffers, which have no read-only form
export interface RunOutcome {
  /**
   * The child's exit code, or `null` when it was killed by a signal (including
   * a timeout) or never started.
   */
  // eslint-disable-next-line unicorn/no-null -- a child killed by a signal has no exit code, and Node's close event reports null
  readonly code: null | number;

  /**
   * The message from a failed spawn (the command was not found, not executable,
   * …). Absent when the child started, whatever exit code it then returned.
   */
  readonly spawnError?: string;
  /** Everything the child wrote to stderr, captured byte-exact. */
  readonly stderr: Buffer;
  /** Everything the child wrote to stdout, captured byte-exact. */
  readonly stdout: Buffer;
  /** `true` when the child was killed because it exceeded `timeoutMs`. */
  readonly timedOut: boolean;
}

/**
 * Run a command to completion and resolve with a {@link RunOutcome} describing
 * what happened. It **never rejects**: a command that cannot be spawned, one
 * that exits non-zero, and one that times out are all reported through the
 * resolved value, so a single `await` covers every case and there is nothing to
 * `try/catch`.
 *
 * The child is spawned directly, **without a shell**, so `args` are passed
 * verbatim — no word-splitting, globbing, or injection from values interpolated
 * into them. Its stdout and stderr are captured as `Buffer`s, byte-exact and
 * un-decoded, so binary output survives; call `.toString()` on them for text.
 *
 * @param command - The executable to run, resolved against `PATH` by the OS.
 * @param args - Arguments passed to the command verbatim. Defaults to none.
 * @param options - {@link RunOptions}: `cwd`, `env`, `input` (piped to stdin),
 * and `timeoutMs`.
 * @returns A promise that resolves with the {@link RunOutcome}; it does not
 * reject.
 *
 * @example
 * ```ts
 * const { code, stdout } = await runProcess('git', ['rev-parse', 'HEAD']);
 * if (code === 0) console.log(stdout.toString().trim());
 *
 * // Feed stdin and read the result back:
 * const { stdout: out } = await runProcess('cat', [], { input: 'piped' });
 *
 * // A missing command is an outcome, not a throw:
 * const { spawnError } = await runProcess('does-not-exist', []);
 * // spawnError: 'spawn does-not-exist ENOENT'
 * ```
 */
export async function runProcess(
  command: string,
  // eslint-disable-next-line unicorn/name-replacements, unicorn/prefer-options-parameter -- mirrors child_process.spawn(command, args, options)
  args: readonly string[] = [],
  options: RunOptions = {},
): Promise<RunOutcome> {
  return await new Promise<RunOutcome>((resolve) => {
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let isSettled = false;
    let timer: NodeJS.Timeout | undefined;

    const settle = (outcome: RunOutcome): void => {
      if (isSettled) {
        return;
      }
      isSettled = true;
      if (timer !== undefined) {
        clearTimeout(timer);
      }
      resolve(outcome);
    };

    let child: ChildProcess | undefined;
    try {
      child = spawn(command, args, spawnOptions(options));
    } catch (error) {
      // spawn throws synchronously only for invalid arguments; a missing or
      // non-executable command arrives as an 'error' event instead. Either way,
      // report it rather than reject.
      settle({
        // eslint-disable-next-line unicorn/no-null -- a child killed by a signal has no exit code, and Node's close event reports null
        code: null,
        spawnError:
          error instanceof Error ? error.message : format('%s', error),
        stderr: Buffer.alloc(0),
        stdout: Buffer.alloc(0),
        timedOut: false,
      });
    }

    if (child === undefined) {
      return;
    }
    const activeChild = child;
    let hasTimedOut = false;

    activeChild.stdout?.on('data', (chunk: Buffer) => {
      stdout.push(chunk);
    });
    activeChild.stderr?.on('data', (chunk: Buffer) => {
      stderr.push(chunk);
    });

    activeChild.on('error', (error: Readonly<Error>) => {
      settle({
        // eslint-disable-next-line unicorn/no-null -- a child killed by a signal has no exit code, and Node's close event reports null
        code: null,
        spawnError: error.message,
        stderr: Buffer.concat(stderr),
        stdout: Buffer.concat(stdout),
        timedOut: hasTimedOut,
      });
    });

    activeChild.on('close', (code) => {
      settle({
        code,
        stderr: Buffer.concat(stderr),
        stdout: Buffer.concat(stdout),
        timedOut: hasTimedOut,
      });
    });

    if (options.timeoutMs !== undefined) {
      timer = setTimeout(() => {
        hasTimedOut = true;
        activeChild.kill('SIGKILL');
      }, options.timeoutMs);
    }

    const { stdin } = activeChild;
    if (stdin === null || options.input === undefined) {
      return;
    }
    stdin.on('error', () => {
      // Ignore EPIPE: the child may close stdin before reading all input.
    });
    stdin.end(options.input);
  });
}

function spawnOptions(options: RunOptions): SpawnOptions {
  return {
    ...(options.cwd !== undefined && { cwd: options.cwd }),
    env:
      options.env === undefined
        ? process.env
        : { ...process.env, ...options.env },
  };
}
