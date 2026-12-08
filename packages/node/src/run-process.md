# `runProcess`

> Run a command to completion and resolve with a `RunOutcome`
> (`{ code, stdout, stderr, timedOut, spawnError? }`). Spawns directly
> (no shell), captures output as byte-exact `Buffer`s, and **never
> rejects** — every failure mode is a field on the resolved value.
> This file is repo-only — it is never published to npm.

## Chosen implementation

A single `Promise` that `spawn`s the child, buffers both output
streams, and `resolve`s once — on `close`, on an `error`, or on a
timeout — guarded by a `settled` flag so whichever fires first wins:

```ts
return new Promise<RunOutcome>((resolve) => {
  // ...buffers, `settled` guard, `settle(outcome)`...
  let child: ChildProcess | undefined;
  try {
    child = spawn(command, args, { cwd, env });
  } catch (error) {
    settle({
      code: null,
      /* empty buffers */ spawnError: messageOf(error),
    });
  }
  if (child !== undefined) {
    child.stdout?.on('data', (c: Buffer) => stdout.push(c));
    child.stderr?.on('data', (c: Buffer) => stderr.push(c));
    child.on('error', (e) =>
      settle({ code: null, /* ... */ spawnError: e.message }),
    );
    child.on('close', (code) => settle({ code /* ... */ }));
    // optional SIGKILL timer; optional stdin write
  }
});
```

The shape follows the four decisions below.

**It resolves, never rejects.** A process that cannot start, one that
exits non-zero, and one that times out are all _outcomes_, not
exceptional control flow — the caller almost always wants to branch on
them, not `try/catch` them. A single resolved record (`code`,
`timedOut`, `spawnError`) lets one `await` see everything, and makes
the non-zero-exit case — the common one — ordinary rather than a
thrown error to unwrap.

**It spawns without a shell.** `args` go to the OS verbatim, so a
value interpolated into them cannot word-split, glob, or inject a
second command. That rules out `exec`-style convenience (no pipes or
`&&` in a command string) on purpose; compose multiple processes in
code instead.

**It captures `Buffer`s, not strings.** No encoding is set, so chunks
are collected and `Buffer.concat`-ed byte-exact. Binary output (an
image, a tarball, a NUL-containing stream) survives intact, and the
caller decodes with `.toString()` when — and in whatever encoding — it
wants text.

**It times out with a manual timer.** `spawn`'s built-in `timeout`
option would kill the child, but the outcome could not then say _why_
it died — a timeout-kill and any other `SIGKILL` look alike. An
explicit timer sets `timedOut` before it kills, so the flag is
unambiguous.

## Alternatives considered

### Reject on failure (`promisify(execFile)`, throw on non-zero)

The Node-idiomatic promise wrappers reject when the command fails or
exits non-zero, folding the exit code into an `Error`. Rejected
because it makes the expected case (a tool that reports failure
through its exit code — `grep`, `diff`, `test`) throw, forcing a
`try/catch` whose job is to _un_-exceptionalize it. The outcome record
carries the same information without the control-flow detour.

### Run through a shell (`exec`, or `spawn(..., { shell: true })`)

Lets a command be a single string with pipes and globs. Rejected as
the default: it reintroduces shell-injection as soon as any value is
interpolated, varies by platform (`cmd.exe` vs `/bin/sh`), and costs
an extra process. A caller who genuinely needs a shell can run
`sh -c`/`cmd /c` explicitly and own that choice.

### Decode stdout/stderr to strings

Setting an encoding would hand back strings and save the caller a
`.toString()`. Rejected because it is lossy: a fixed encoding corrupts
binary output and mangles any stream whose encoding the utility cannot
know. Bytes are the honest lowest common denominator; decoding is the
caller's decision.

### Merge `env` vs replace it

`spawn` _replaces_ `process.env` when you pass `env`, so
`{ FOO: '1' }` would hand the child an environment with no `PATH`. We
merge onto `process.env` instead, so the child inherits the parent and
overrides only what is named. Setting a key to `undefined` deletes it,
which is the escape hatch for the rare case that wants a variable
gone. (A fully clean environment is the one thing this makes slightly
harder; it is the right trade for not silently breaking `PATH`.)

## Performance

No benchmark. The cost here is dominated by the OS spawning a process
and by the child's own work and I/O — not by anything this wrapper
does, which is a few event handlers and `Buffer.concat`. A
microbenchmark would measure the host and the child, not this code, so
there is no `hz` table to report (see
[ADR-0003](../../../docs/adr/0003-substantiating-performance-claims.md)).

## Gotchas

- **Output is captured unbounded.** There is no `maxBuffer` cap; a
  child that writes gigabytes to stdout grows the parent's memory
  until it writes. Fine for the bounded output of ordinary commands;
  stream it yourself if the volume is open-ended. (A future `maxBytes`
  option could cap it.)
- **A timeout kills the child, not its descendants.** `SIGKILL` goes
  to the spawned process; grandchildren it detached keep running.
  Reaping a whole process tree is platform-specific and out of scope.
- **`timedOut` pairs with `code: null`.** A killed child has no exit
  code, so on timeout `code` is `null` and `timedOut` is `true`. A
  `null` code with `timedOut: false` means the child was killed by
  some _other_ signal.
- **`spawnError` vs a non-zero `code`.** `spawnError` is set only when
  the child never ran (not found, not executable). A child that ran
  and failed has `spawnError` absent and a non-zero `code` — don't
  conflate the two.
- **stdin errors are swallowed.** If `input` is supplied and the child
  exits without reading it, the resulting `EPIPE` on stdin is ignored
  rather than surfaced, so it cannot crash the parent.
