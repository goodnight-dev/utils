---
'@goodnight-dev/node': patch
---

Fix a race in `fingerprintDirSync`'s content mode. It classified each
entry with `lstat` and then read it again by path, so a writer that
replaced a file in between could make the read follow a symlink out of
the tree, or block on a FIFO. A file is now read through a descriptor
opened without following a symlink or waiting on a FIFO, and only if
it is still the regular file the walk classified. An entry replaced or
removed between the walk classifying it and reading it is now skipped,
as one removed before the walk reached it already was, where the call
used to read the replacement or throw (`ENOENT`, `EINVAL`).
Fingerprints of a tree that does not change during the walk are
unchanged. A directory replaced by a symlink mid-walk can still lead
the walk out of the tree, as the function's documentation now says:
Node has no way to walk a tree by descriptor.
