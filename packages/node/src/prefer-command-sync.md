# `preferCommandSync`

> Choose a command to run from a preference list: the first of
> `[command, ...fallbacks]` that resolves on `PATH`, else `command`
> unchanged. A thin, intent-revealing wrapper over `whichSync`. This
> file is repo-only — it is never published to npm.

## Chosen implementation

```ts
export function preferCommandSync(
  command,
  fallbacks = [],
  options = {},
) {
  for (const candidate of [command, ...fallbacks]) {
    if (whichSync(candidate, options) !== undefined) {
      return candidate;
    }
  }
  return command;
}
```

The whole function is the preference loop; the two decisions worth
stating are about its return value.

**It returns a command _name_, not a resolved path.** The job is to
pick between interchangeable names — the canonical case is `python`
with a `python3` fallback — and the chosen name is then handed to
`runProcess`, which resolves it again via the OS. Returning
`whichSync`'s absolute path would be a different, lower- level answer;
a caller who wants the path calls `whichSync` directly.

**When nothing resolves, it returns `command` unchanged, not
`undefined`.** The caller is going to spawn _something_; handing back
the original command lets them spawn it and get the real, specific
"not found" error from the attempt, instead of having to invent one
from an `undefined`. The fallback is a best-effort pick, not a
guarantee that the result exists.

## Alternatives considered

### Return `undefined` when nothing is found

Stricter, but it pushes a decision back onto every caller — "I got
`undefined`, now what do I spawn?" — whose answer is almost always
"the original command, and let it fail loudly." Returning `command`
encodes that answer once, here.

### Return the resolved path instead of the name

Would save `runProcess` from resolving the name again, but it
conflates two jobs: `whichSync` resolves a name to a path;
`preferCommandSync` chooses among names. Keeping them separate means
`preferCommandSync`'s output is always a spawnable name, whether or
not it was found — which `whichSync`'s `string | undefined` path
cannot be.

## Gotchas

- **The result is a name, and may not exist.** If neither the command
  nor any fallback resolves, you get the original `command` back —
  spawning it is how you learn it is missing.
- **Resolution follows `whichSync`.** Options are forwarded, so the
  same `path`, `PATHEXT`, and separator rules (and the POSIX
  execute-bit requirement) apply.
