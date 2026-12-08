# `findUpSync`

> Walk upward from a starting directory to the nearest ancestor that
> contains an entry named `name` (or any of several names) and return
> the absolute path to that entry — or `undefined` at the filesystem
> root. Synchronous. This file is repo-only — it is never published to
> npm.

## Chosen implementation

```ts
export function findUpSync(
  name: string | readonly string[],
  options: FindUpOptions = {},
): string | undefined {
  const names = typeof name === 'string' ? [name] : name;
  const type = options.type ?? 'any';
  const stopAt =
    options.stopAt === undefined
      ? undefined
      : resolve(options.stopAt);

  let directory = resolve(options.cwd ?? process.cwd());
  const { root } = parse(directory);

  for (;;) {
    for (const candidate of names) {
      const entry = join(directory, candidate);
      const stats = statOrUndefined(entry); // statSync, throwIfNoEntry: false
      if (stats !== undefined && matchesType(stats, type)) {
        return entry;
      }
    }
    if (directory === root || directory === stopAt) return undefined;
    directory = dirname(directory);
  }
}
```

The loop is the obvious one — climb parent by parent, give up at the
root — but two decisions inside it are deliberate.

**It returns the matched entry, not the directory that holds it.** The
dojo spec this was lifted from returned the containing directory,
because its one caller wanted a repo root. Returning the entry is
strictly more general: the entry _is_ the thing you usually want to
open (a config file, a lockfile), and the containing directory is one
`dirname` away when you do want it. Returning the directory instead
throws information away — with an array of names it cannot say _which_
name matched, and for `type: 'dir'` it is actively confusing, handing
back the parent of the directory you found rather than the directory
itself. `findRepoRoot` becomes a one-liner on top:
`dirname(findUpSync(marker))`.

**It probes each candidate with `statSync`, not `readdirSync`.**
Asking "is there an entry named _X_ here, of the right kind?" is one
`statSync` call that returns the entry's `Stats` (so the `type` filter
is free) and, with `throwIfNoEntry: false`, resolves a miss to
`undefined` instead of throwing — no exception on the common case,
which is most directories on the way up. The `try/catch` is only for
the rare un-`stat`-able entry (a permission error, a symlink loop),
which is treated as "not a match" so the walk continues.

## Alternatives considered

### Return the containing directory (the original spec)

```ts
return directory; // instead of `join(directory, candidate)`
```

What dojo's `findRepoRoot` wanted, and marginally less typing _for
that one case_. Rejected as the general contract for the reasons
above: it loses the matched entry, misbehaves for `type: 'dir'`, and
cannot report which of several names matched. The repo-root case it
optimizes for is recovered with a single `dirname`, so nothing is lost
by returning the richer value.

### Scan each directory with `readdirSync`

```ts
const entries = new Set(readdirSync(directory));
for (const candidate of names)
  if (entries.has(candidate)) {
    /* ... */
  }
```

Membership against a listing instead of a probe per name. Honestly,
this is the better shape for _one_ corner: searching many names
against consistently tiny directories, where a single listing beats
`names.length` separate `stat`s. It loses everywhere else that matters
here — a listing enumerates _every_ sibling before it can answer
(expensive for a deep ancestor like a sprawling project root or a
`node_modules` parent), it still needs a second `stat` to honor
`type`, and it cannot stop at the first matching name. For the usual
call — one to three names, directories of any size — the probe does
less work and quits sooner, so it is the default.

### An asynchronous `findUp`

A promise-returning version (`await findUp(...)`) that never blocks
the event loop. The right tool on a server's request path, but the
wrong default here: this utility's jobs — resolving configuration,
locating a repo root — happen at startup or build time, where
synchronous code is simpler and the blocking is inconsequential. The
`Sync` suffix is deliberate so the name `findUp` stays free for an
asynchronous sibling if one is ever warranted.

### A throwing "must find" variant

```ts
findUpOrThrow(name, options); // throws instead of returning undefined
```

Convenient when a missing marker is a fatal error (dojo's
`findRepoRoot` throws). Kept out of the surface so there is one
function with one return contract; the caller decides whether absence
is fatal, which is a clause at the call site:
`findUpSync(marker) ?? throwMissingRepoRoot()`.

## Performance

No `hz` table here, on purpose. This is an I/O-bound walk whose cost
is syscalls, and timing real filesystem calls is dominated by the
host's cache state, disk, and OS scheduler — the noisy, non-portable
kind of microbenchmark
[ADR-0003](../../../docs/adr/0003-substantiating-performance-claims.md)
warns against treating as a guarantee. The performance argument is
structural instead, and holds on any host: per directory the probe
issues at most `names.length` `statSync` calls and returns on the
first hit, where a `readdirSync` scan enumerates the whole directory
before it can answer and then needs a second `stat` to apply `type`.
The claim is about the _shape_ of the work — how many syscalls, and
how much each returns — not a measured ratio.

## Gotchas

- **Synchronous and blocking.** It blocks the thread on each
  `statSync`. Fine at startup or build time; reach for an asynchronous
  walk on a server hot path.
- **Symlinks are followed.** `stat` (not `lstat`) resolves links, so a
  symlink to a directory satisfies `type: 'dir'`, and a broken symlink
  matches nothing (its `stat` is a miss). That is usually what a
  config lookup wants.
- **`stopAt` is inclusive.** The `stopAt` directory is itself checked;
  the walk only gives up _after_ it comes up empty there. A `stopAt`
  that is not an ancestor of `cwd` is never reached, so the walk ends
  at the root as usual.
- **Array order breaks ties within a directory only.** The nearest
  ancestor containing _any_ of the names wins first; among names
  present in that one directory, earlier names in the array win. A
  closer directory always beats a more-preferred name that only
  appears higher up.
- **The result is absolute.** `cwd` is resolved up front, so the
  returned path is absolute even when `cwd` (or the default
  `process.cwd()`) was relative.
- **A name may carry path segments.** `name` is `join`-ed onto each
  directory, so `findUpSync('.config/app.json')` finds the nearest
  ancestor that has that nested entry — not only bare filenames.
