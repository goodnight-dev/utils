<!-- eslint-disable-line unicorn/name-replacements -- named for fingerprintDirSync, which keeps Node's dir abbreviation (readdirSync, mkdirSync) -->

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
that matter are in what each field holds, how they are combined, and
how a file is read.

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
but not descended. The walk of a tree that is not changing therefore
cannot loop or wander outside the tree.

**A file is read through a descriptor, and only if it is still the
file the walk classified.** The walk classifies an entry with
`lstatSync` and reads it afterward, and a writer can replace the entry
in between. A read by path would then read whatever the path names by
that time: through a symlink put in place of the file, out of the
tree; from a FIFO, blocking until something writes to it; or, with the
file removed, nothing, throwing `ENOENT`. So content mode hashes a
file through `digestFile`:

```ts
function digestFile(absolute, classified, algorithm) {
  let descriptor;
  try {
    descriptor = openSync(absolute, READ_FLAGS);
  } catch (error) {
    const current = lstatOrUndefined(absolute);
    // Still the same file: a real failure, such as EACCES.
    if (current !== undefined && isSameFile(current, classified)) {
      throw error;
    }
    return undefined; // replaced or removed since the lstat: skip it
  }
  try {
    // A regular file with the lstat's device and inode, or skip it.
    return isSameFile(fstatSync(descriptor), classified)
      ? createHash(algorithm)
          .update(readFileSync(descriptor))
          .digest('hex')
      : undefined;
  } finally {
    closeSync(descriptor);
  }
}
```

- `READ_FLAGS` is `O_RDONLY | O_NOFOLLOW | O_NONBLOCK | O_NOCTTY`.
  `O_NOFOLLOW` makes the open fail on a symlink put in place of the
  file, rather than follow it. `O_NONBLOCK` makes it return at once on
  a FIFO, where a plain open would wait for a writer; on a regular
  file it changes nothing. `O_NOCTTY` keeps a terminal device from
  becoming the process's controlling terminal, which on Linux an open
  could otherwise do.
- The descriptor must then be a regular file with the device and inode
  of the walk's `lstat`, so nothing but the file the walk classified
  is read: not a FIFO or a device put in its place, and not another
  file renamed over it. Comparing the type as well as the inode covers
  a filesystem that reuses a removed file's inode number at once.
- Windows defines none of the three flags (Node leaves them
  `undefined`), so there the identity check guards alone: an open that
  follows a symlink put in place of the file lands on another inode,
  and the read is refused.
- When the open fails, the path is examined again rather than the
  error code: if it still names the classified file, the failure is
  real and propagates as before (`EACCES` for a file the caller cannot
  read); otherwise the entry changed and is skipped. The code a
  replaced entry raises depends on the platform and on the
  replacement: `ELOOP` for a symlink under `O_NOFOLLOW`, but `EMLINK`
  on FreeBSD; `ENXIO` for a socket on Linux, and on macOS an error
  libuv has no name for.
- A symlink's target is read by path, since `readlinkSync` follows
  nothing and returns only a string. It needs nothing the walk's
  `lstat` did not, so once that `lstat` succeeded it fails only when
  the path no longer names a symlink (`EINVAL`, or `ENOENT` once it is
  removed) or the disk fails (`EIO`, which a failed `lstat` also
  skips). Any failure skips the entry.

An entry skipped this way is treated like one removed before its
`lstat`, which the walk already skipped: the fingerprint describes the
tree as the walk found it. The cost is about 1% on a tree of 1,000
small files (see Benchmarks); the alternatives below say what else was
weighed.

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
It is a correct alternative the benchmark measures
([`fingerprint-dir-sync.alternatives.ts`](./fingerprint-dir-sync.alternatives.ts)).

### Read each file again by path (the original implementation)

```ts
const stats = lstatSync(absolute);
// ...
if (stats.isFile()) {
  value = createHash(algorithm)
    .update(readFileSync(absolute))
    .digest('hex');
}
```

What `fingerprintDirSync` did until the descriptor read replaced it.
On a tree that does not change during the walk its digest is
byte-for-byte the chosen one, and it is about 1% faster on 1,000 small
files, since it skips the `fstat` that checks the descriptor (see
Benchmarks). **Disqualified on safety**: the read uses the path again,
so a writer that replaces the file after the `lstat` decides what is
read, as described above. CodeQL's `js/file-system-race` query reports
the pattern. Kept runnable as `fingerprintDirByPath`, with its read in
a function of its own as in the chosen code, so the benchmark compares
the two reads in the same shape;
[`fingerprint-dir-sync.alternatives.test.ts`](./fingerprint-dir-sync.alternatives.test.ts)
checks its parity on an unchanging tree and shows its read following a
symlink swapped in after the `lstat`.

### Check the identity only where `O_NOFOLLOW` is missing

On macOS and Linux, `O_NOFOLLOW`, `O_NONBLOCK`, and the regular-file
check already keep the read to a regular file at the path itself, so
the device and inode comparison could be left to Windows. That would
keep the original's result when a regular file replaces the classified
one between the `lstat` and the open (an editor saving through a
temporary file and a rename): it would hash the new file where the
chosen code skips it. Rejected: the comparison also catches a
directory above the file swapped for a symlink in that window, and one
rule on every platform is easier to state and to test than two. The
cost is that a save landing in that window drops the file from that
one fingerprint.

### A read loop sized by the descriptor's `fstat`

`readFileSync(descriptor)` runs an `fstat` of its own to size its
buffer, so each file is examined twice. A loop of `readSync` calls
sized by the first `fstat` would save one, and so win back at most the
1% the descriptor read costs. Not adopted: it would re-implement the
edge cases `readFileSync` handles (a file that reports a size of 0 but
has content, a file that shrinks mid-read) for a gain within noise.
Streaming each file into the hash in fixed-size chunks is the change
worth measuring instead: it would also lift the 2 GiB limit that
`readFileSync` imposes, which makes content mode throw on a larger
file.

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

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what this substantiates is that the
chosen streaming combine carries no time penalty over materializing
the manifest, and what reading through a descriptor costs. Regenerate
with `pnpm bench`. The runnable candidates live in
[`fingerprint-dir-sync.alternatives.ts`](./fingerprint-dir-sync.alternatives.ts);
their correctness is gated by
[`fingerprint-dir-sync.alternatives.test.ts`](./fingerprint-dir-sync.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-10, modules loaded natively (no Vite module runner),
`key: 'content'`, over the synthetic trees in
[`node.fixtures.ts`](./node.fixtures.ts): `createFingerprintTree`
(four files, about 650 KB) for the combine, and `createManyFilesTree`
(1,000 files of about 250 bytes) for the read. Higher `hz`
(fingerprints per second) is better. Method: twelve rounds, each
running the bench file once in its own task order and once reversed;
runs with a row above ±1% RME were dropped (other work on the machine
held the load average between 3.4 and 9.1), and each table is the kept
run, in the file's order, nearest the median.

**Combine**, over `createFingerprintTree`:

| Implementation                       | hz (ops/s) |    RME | vs. chosen         |
| ------------------------------------ | ---------: | -----: | ------------------ |
| **chosen** (streaming combine)       |      1,820 | ±0.78% | —                  |
| materialized manifest (build string) |      1,821 | ±0.93% | tie (within noise) |

**Read**, over `createManyFilesTree`:

| Implementation                         | hz (ops/s) |    RME | vs. chosen                 |
| -------------------------------------- | ---------: | -----: | -------------------------- |
| **chosen** (read through a descriptor) |      39.16 | ±0.47% | —                          |
| original (read again by path)          |      39.64 | ±0.57% | 1.2% faster — disqualified |

Reading the tables:

- **Combine.** The order flips from run to run: across the sixteen
  kept runs the chosen streaming combine ran between 1.4% slower and
  3.8% faster than the manifest, with a median within 0.2% of it, and
  whichever ran second led in thirteen of them. So on time the two are
  a tie: assembling the manifest as one string and streaming its
  fields into the hash cost the same. Content mode spends almost all
  of its time hashing the files' bytes, which both do identically, so
  there is little combine left to separate them.
- **Why stream, then.** Equal time, less memory. The streaming combine
  never holds the whole manifest at once, so the choice is free on the
  clock and cheaper in allocation — the reason to prefer it is not
  speed but that it gives up nothing to gain the smaller footprint.
- **Read.** The descriptor read was the slower of the two in each of
  the six kept runs, by 0.9% to 3.2% (median 1.3%), and in 18 of all
  24 runs. That is about 0.3 µs per file, in line with the one extra
  `fstat` it makes. The original read is faster only because it does
  not check what it reads; it stays disqualified, and the 1% is the
  price of the check.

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
- **A tree that changes during the walk is fingerprinted as found.**
  An entry replaced or removed between the walk classifying it and
  reading it is skipped, like one removed before the walk reached it.
  A file an editor saves through a rename in that window drops out of
  that one fingerprint; the next call sees it.
- **A directory swapped for a symlink can still redirect the walk.**
  `readdirSync`, `lstatSync`, and `openSync` each resolve every
  directory in the path again, and `O_NOFOLLOW` guards only the last
  component. A writer who replaces a directory with a symlink after
  the walk lists it can send the walk's reads outside the tree.
  Closing that needs calls relative to a directory descriptor
  (`openat`), which Node does not offer. Do not fingerprint a tree
  that someone less trusted than the caller can change while the walk
  runs.
- **A leased file fails instead of waiting.** On Linux, a file under a
  lease that another process holds (Samba takes them) makes an
  `O_NONBLOCK` open fail with `EWOULDBLOCK` rather than wait for the
  lease to break, so the call throws where a plain read would have
  waited.
- **`algorithm` must be one OpenSSL knows.** It is passed to
  `crypto.createHash`, which throws synchronously on an unknown name.
