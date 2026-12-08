# `fingerprintDirSync`

> A stable, order-independent fingerprint (hex digest) of a directory
> tree, from each file's relative path plus its modification time
> (`mtime`, the fast default) or a hash of its contents (`content`,
> the robust option). `''` for a missing directory. This file is
> repo-only — it is never published to npm.

## Chosen implementation

Two steps: reduce the tree to a sorted list of entries, then hash a
NUL-delimited manifest of them.

```ts
export function fingerprintDirSync(dir, options = {}) {
  const algorithm = options.algorithm ?? 'sha256';
  const entries = collectEntries(
    dir,
    options.key ?? 'mtime',
    algorithm,
  );
  if (entries === undefined) return ''; // missing directory

  const hash = createHash(algorithm);
  for (const entry of entries) {
    hash.update(entry.path);
    hash.update(NUL);
    hash.update(entry.kind);
    hash.update(NUL); // 'file' | 'link'
    hash.update(entry.value);
    hash.update(NUL); // mtimeMs | content digest | link target
  }
  return hash.digest('hex');
}
```

`collectEntries` walks the tree with `readdirSync` + `lstatSync`,
recording each file and symlink as `{ path, kind, value }` and
**sorting by path** — that sort is what makes the result independent
of the order the filesystem happens to list entries in. The decisions
that matter are in what each field holds and how they are combined.

**The manifest is NUL-delimited, and content values are fixed-length
digests.** A fingerprint has to be injective on "different tree →
different bytes hashed", and the enemy is ambiguity at field
boundaries. Two guards remove it: a `NUL` between every field (no
path, kind marker, mtime, digest, or symlink target can contain a
`NUL`), and, in content mode, reducing each file to a fixed-length hex
digest rather than splicing its raw bytes into the manifest. Without
them, a path and a value run together and distinct trees can collide —
see the disqualified alternative below.

**Paths are normalized to POSIX separators.** `relative(root, entry)`
yields `\`-separated paths on Windows; the fingerprint replaces them
with `/` so the same tree hashes identically on any platform. (On
POSIX this is a no-op.)

**`mtime` is the default, `content` the opt-in.** The common job is a
build cache key, where "did anything change?" is answered fastest by
modification times — no file is read. `content` reads and hashes every
byte, which is the right answer when timestamps are unreliable (a
restored checkout, a filesystem with coarse `mtime`), and the wrong
default to pay for when they are not.

**Symlinks are recorded, never followed.** `lstatSync` classifies
without dereferencing, so a symlink contributes its target string
(content mode) or its own `mtime`, and a symlinked directory is noted
but not descended. The walk therefore cannot loop or wander outside
the tree.

## Alternatives considered

### Materialize the manifest, then hash once

```ts
const manifest = entries
  .map((e) => `${e.path}\0${e.kind}\0${e.value}\0`)
  .join('');
return createHash(algorithm).update(manifest).digest('hex');
```

Correct, and **byte-for-byte identical** to the chosen output —
hashing `a + b` is hashing `a` then `b`, so streaming the fields into
the hash and concatenating them first produce the same digest. The
only difference is that this builds the whole manifest string in
memory. Benchmarked below: the two are within run-to-run noise, so
streaming is chosen for costing nothing while avoiding the allocation.
It is the correct alternative the benchmark measures
([`fingerprint-dir-sync.alternatives.ts`](./fingerprint-dir-sync.alternatives.ts)).

### Concatenate path and bytes with no separator (naive)

```ts
for (const file of sortedFiles) {
  hash.update(file);
  hash.update(readFileSync(file));
}
```

The intuitive one-pass hash — and it is **wrong**. With no delimiter
the path and the content abut, so `{ 'ab' -> 'c' }` and
`{ 'a' -> 'bc' }` both hash the bytes `"abc"` and collide, reporting
an unchanged cache for two different trees. Disqualified by
[`fingerprint-dir-sync.alternatives.test.ts`](./fingerprint-dir-sync.alternatives.test.ts),
which builds exactly that pair and asserts the naive scheme collides
where the chosen one keeps them distinct. Kept runnable as the
cautionary example the delimiters exist to defeat.

### Follow symlinks / include empty directories

Dereferencing symlinks would let a cache key reflect files outside the
tree and open the door to cycles; recording empty directories would
make a fingerprint sensitive to scaffolding that holds no content.
Both were dropped as more surprise than signal: the fingerprint is of
the _files_ reachable without leaving the tree.

## Benchmarks

Evidence for the claim above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what this substantiates is that the
chosen streaming combine carries no time penalty over materializing
the manifest. Regenerate with `pnpm bench`. The runnable candidate
lives in
[`fingerprint-dir-sync.alternatives.ts`](./fingerprint-dir-sync.alternatives.ts);
its correctness is gated by
[`fingerprint-dir-sync.alternatives.test.ts`](./fingerprint-dir-sync.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-05, modules loaded natively (no Vite module runner), over the
synthetic tree in [`node.fixtures.ts`](./node.fixtures.ts)
(`createFingerprintTree`), `key: 'content'`. Higher `hz` (fingerprints
per second) is better.

| Implementation                       | hz (ops/s) |    RME | vs. chosen         |
| ------------------------------------ | ---------: | -----: | ------------------ |
| **chosen** (streaming combine)       |      1,840 | ±0.88% | —                  |
| materialized manifest (build string) |      1,801 | ±1.32% | tie (within noise) |

Reading the table:

- The order flips from run to run — this snapshot has the streaming
  combine ahead by 2%, and repeated runs put the manifest ahead by as
  much as 4% — so on time the two are a tie: assembling the manifest
  as one string and streaming its fields into the hash cost the same.
  Content mode spends almost all of its time hashing the files' bytes,
  which both do identically, so there is little combine left to
  separate them.
- **Why stream, then.** Equal time, less memory. The streaming combine
  never holds the whole manifest at once, so the choice is free on the
  clock and cheaper in allocation — the reason to prefer it is not
  speed but that it gives up nothing to gain the smaller footprint.

## Gotchas

- **Synchronous and blocking.** It reads the whole tree with blocking
  syscalls (and, in content mode, reads every file). Intended for
  build-time use, not a server hot path.
- **`mtime` precision is the filesystem's.** The default compares
  `mtimeMs`; a filesystem with second-granularity timestamps, or a
  tool that rewrites them, can make two different trees look
  identical. `key: 'content'` is the escape hatch — it reads bytes and
  ignores time.
- **Missing vs empty.** A directory that does not exist returns `''`;
  a directory that exists with no files returns a stable, non-empty
  digest (the hash of an empty manifest). Test for `''` to detect "not
  there", not "nothing in it".
- **Not a directory throws.** Passing a path that exists but is a file
  (or anything non-directory) throws, rather than fingerprinting the
  single file — the function's contract is a tree.
- **Symlinks are their target, not their contents.** A symlink
  contributes its target string (content mode) or its own `mtime`;
  retargeting it changes the fingerprint, but editing the file it
  points at does not (that file is hashed on its own only if it is
  inside the tree).
- **Special files are skipped.** Sockets, FIFOs, and devices have no
  reproducible content and do not contribute.
- **`algorithm` must be one OpenSSL knows.** It is passed to
  `crypto.createHash`, which throws synchronously on an unknown name.
