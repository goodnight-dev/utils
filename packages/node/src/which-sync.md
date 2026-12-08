# `whichSync`

> Resolve an executable on `PATH` the way the OS would, returning its
> absolute path or `undefined`. Honors a path-separator short-circuit,
> Windows `PATHEXT`, and the POSIX execute bit. Synchronous. This file
> is repo-only — it is never published to npm.

## Chosen implementation

```ts
export function whichSync(command, options = {}) {
  const extensions = executableExtensions(options); // [''] on POSIX; ['', ...PATHEXT] on Windows

  if (hasPathSeparator(command)) {
    // A path, not a name: resolve it directly, like the shell runs ./build.
    return firstExecutable(
      resolve(options.cwd ?? process.cwd(), command),
      extensions,
    );
  }

  for (const directory of (
    options.path ??
    process.env.PATH ??
    ''
  ).split(delimiter)) {
    if (directory === '') continue;
    const found = firstExecutable(
      join(resolve(directory), command),
      extensions,
    );
    if (found !== undefined) return found;
  }
  return undefined;
}
```

`firstExecutable` tries each extension in turn and returns the first
candidate that `isExecutableFile` accepts; `isExecutableFile` is one
`statSync` (`throwIfNoEntry: false`) to confirm a regular file, then
the execute bit via `accessSync(X_OK)` on POSIX — skipped on Windows,
where the extension already settled executability.

Three decisions shape it:

**It probes with `statSync`, not a directory listing.** Same reasoning
as `findUpSync`: checking `join(dir, command)` directly is one syscall
per directory and stops at the first hit, where reading each `PATH`
directory and scanning it enumerates every executable on the system
before finding one.

**It resolves a command with a separator directly.**
`whichSync('./build')` or `whichSync('/usr/bin/node')` is a path, so
it is resolved against `cwd` (or taken as absolute) rather than
searched on `PATH` — exactly what a shell does, and what makes the
result safe to hand to `runProcess`.

**`PATHEXT` is driven by the environment, not hard-coded.** On Windows
the extensions come from `PATHEXT` (overridable via
`options.pathExt`), with the empty extension first so `node.exe`
resolves as given before `node` → `node.COM` → `node.EXE`. On POSIX
the only "extension" is the empty string and the execute bit is the
real test.

## Alternatives considered

### Read each `PATH` directory and scan it

```ts
const names = new Set(readdirSync(directory));
if (names.has(command)) {
  /* ... */
}
```

Rejected for the probe, for the same reason as in `findUpSync`: a
listing does far more work than a single `statSync` (a busy `PATH`
directory holds hundreds of executables), it still needs a second
`stat`/`access` to check the file is runnable, and it cannot
early-exit. The probe asks one precise question per directory.

### Shell out to `which` / `where`

Spawning the system `which` (POSIX) or `where` (Windows) would reuse
the OS's own resolver. Rejected: it costs a subprocess, parses
locale-dependent output, and depends on those tools being installed
and behaving consistently — a lot of surface for a lookup that is a
few `statSync` calls done in-process, with no third-party or
subprocess dependency.

### Gate `PATHEXT` on the platform only, not the environment

Hard-coding the Windows extension list (or reading `PATHEXT` but
ignoring an override) is simpler, but threading `pathExt` (and `path`)
through as options is what makes the resolver testable off Windows and
configurable for odd setups — worth the two extra fields.

## Performance

No benchmark, by the same argument as `findUpSync`: the cost is
`statSync` / `accessSync` syscalls, and timing them is host- and
`PATH`-dependent noise rather than a property of this code (see
[ADR-0003](../../../docs/adr/0003-substantiating-performance-claims.md)).
The structural claim stands on any host — one probe per directory,
stopping at the first match.

## Gotchas

- **Synchronous and blocking.** It blocks on `statSync`/`accessSync`
  per candidate. Intended for startup/build-time resolution, not a
  server hot path.
- **POSIX needs the execute bit.** A readable-but-not-executable file
  on `PATH` is _not_ a match on POSIX (`accessSync(X_OK)` fails); on
  Windows the extension decides, and the bit is irrelevant.
- **The Windows branch is not exercised in CI.** CI runs on Linux, so
  the `PATHEXT` / no-execute-bit path is covered by reasoning and the
  injectable `pathExt` option, not by a Windows test run.
- **It returns an absolute path.** `PATH` directories and
  separator-bearing commands are both run through `resolve`, so the
  result is absolute regardless of how `PATH` or `cwd` were written.
- **A match means "a regular file that passes the executable test"** —
  not that the file is a valid program. A corrupt or
  wrong-architecture binary still resolves; only running it reveals
  that.
