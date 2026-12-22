import { ChildProcess } from 'node:child_process';
import { mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';

import { runProcess } from './run-process';

// The current Node binary is a guaranteed-present executable; `-e` runs an
// inline script, so these tests need nothing on PATH but Node itself.
const NODE = process.execPath;

/** An exit code other than success (0) and the generic failure (1). */
const DISTINCT_EXIT_CODE = 3;

/** A byte that is never valid in UTF-8, so a text decode would replace it. */
const INVALID_UTF8_BYTE = 0xff;

/** Bytes a text round trip would not preserve: a NUL and an invalid byte. */
const RAW_BYTES = [0, 1, INVALID_UTF8_BYTE];

/**
 * 4 MiB: more than an OS pipe buffers (64 KiB on Linux), so writing it to a
 * child that never reads outlasts the child.
 */
const UNREAD_INPUT_BYTES = 4_194_304;

describe('runProcess', () => {
  it('captures stdout and a zero exit code', async () => {
    const outcome = await runProcess(NODE, [
      '-e',
      'process.stdout.write("hi")',
    ]);
    expect(outcome.code).toBe(0);
    expect(outcome.stdout.toString()).toBe('hi');
    expect(outcome.stderr.toString()).toBe('');
    expect(outcome.timedOut).toBe(false);
    expect(outcome.spawnError).toBeUndefined();
  });

  it('captures stderr separately from stdout', async () => {
    const outcome = await runProcess(NODE, [
      '-e',
      'process.stderr.write("boom")',
    ]);
    expect(outcome.stdout.toString()).toBe('');
    expect(outcome.stderr.toString()).toBe('boom');
  });

  it('reports a non-zero exit code without a spawnError', async () => {
    const outcome = await runProcess(NODE, [
      '-e',
      `process.exit(${String(DISTINCT_EXIT_CODE)})`,
    ]);
    expect(outcome.code).toBe(DISTINCT_EXIT_CODE);
    expect(outcome.spawnError).toBeUndefined();
  });

  it('reports a failed spawn as spawnError, never a rejection', async () => {
    const outcome = await runProcess('this-command-does-not-exist-xyz', []);
    expect(outcome.code).toBeNull();
    expect(outcome.spawnError).toBeDefined();
    expect(outcome.stdout).toHaveLength(0);
  });

  it('pipes input to stdin', async () => {
    const outcome = await runProcess(
      NODE,
      ['-e', 'process.stdin.pipe(process.stdout)'],
      { input: 'piped-in' },
    );
    expect(outcome.stdout.toString()).toBe('piped-in');
  });

  it('captures output byte-exact as a Buffer', async () => {
    const outcome = await runProcess(NODE, [
      '-e',
      `process.stdout.write(Buffer.from(${JSON.stringify(RAW_BYTES)}))`,
    ]);
    expect([...outcome.stdout]).toStrictEqual(RAW_BYTES);
  });

  it('merges env onto process.env so the child keeps PATH', async () => {
    const script =
      'process.stdout.write((process.env.FOO ?? "") + ":" + (process.env.PATH ? "PATH" : "noPATH"))';
    const outcome = await runProcess(NODE, ['-e', script], {
      env: { FOO: 'bar' },
    });
    expect(outcome.stdout.toString()).toBe('bar:PATH');
  });

  it('runs in the given cwd', async () => {
    const prefix = path.join(tmpdir(), 'run-process-');
    const directory = realpathSync(mkdtempSync(prefix));
    try {
      const outcome = await runProcess(
        NODE,
        ['-e', 'process.stdout.write(process.cwd())'],
        { cwd: directory },
      );
      expect(outcome.stdout.toString()).toBe(directory);
    } finally {
      rmSync(directory, { force: true, recursive: true });
    }
  });

  it('reports arguments that spawn rejects outright as spawnError', async () => {
    const outcome = await runProcess(NODE, ['-e', '\0']);
    expect(outcome.code).toBeNull();
    expect(outcome.spawnError).toMatch(/null bytes/v);
    expect(outcome.stdout).toHaveLength(0);
    expect(outcome.timedOut).toBe(false);
  });

  it('reports a spawn that throws something other than an Error as its text', async () => {
    vi.resetModules();
    vi.doMock(import('node:child_process'), async (importOriginal) => ({
      ...(await importOriginal()),
      spawn: (): never => {
        const notAnError: unknown = 'spawn failed';
        // eslint-disable-next-line @typescript-eslint/only-throw-error -- a spawn that throws something other than an Error, which runProcess still reports
        throw notAnError;
      },
    }));
    try {
      const { runProcess: runWithBrokenSpawn } = await import('./run-process');
      const outcome = await runWithBrokenSpawn(NODE);
      expect(outcome.spawnError).toBe('spawn failed');
    } finally {
      vi.doUnmock('node:child_process');
    }
  });

  // Node emits close after error for a command it cannot start, once the child's
  // streams have closed. By then a test that awaits only the outcome may be
  // over, so here the test emits both, on a child that was never started.
  it('keeps the first outcome when close follows error', async () => {
    const child = new ChildProcess();
    vi.resetModules();
    // eslint-disable-next-line vitest/prefer-import-in-mock -- the stand-in spawn returns a bare ChildProcess, which the module's overloads of spawn do not accept
    vi.doMock('node:child_process', async (importOriginal) => ({
      ...(await importOriginal<Record<string, unknown>>()),
      spawn: (): ChildProcess => child,
    }));
    try {
      const { runProcess: runWithStandIn } = await import('./run-process');
      const running = runWithStandIn(NODE);
      child.emit('error', new Error('spawn failed'));
      child.emit('close', 0);
      const outcome = await running;
      expect(outcome.code).toBeNull();
      expect(outcome.spawnError).toBe('spawn failed');
    } finally {
      vi.doUnmock('node:child_process');
    }
  });

  it('ignores the broken pipe when a child exits without reading its input', async () => {
    const outcome = await runProcess(NODE, ['-e', 'process.exit(0)'], {
      input: Buffer.alloc(UNREAD_INPUT_BYTES),
    });
    expect(outcome.code).toBe(0);
    expect(outcome.spawnError).toBeUndefined();
  });

  it('kills a child that exceeds timeoutMs and sets timedOut', async () => {
    const outcome = await runProcess(
      NODE,
      ['-e', 'setTimeout(() => undefined, 10_000)'],
      { timeoutMs: 250 },
    );
    expect(outcome.timedOut).toBe(true);
    expect(outcome.code).toBeNull();
  });
});
