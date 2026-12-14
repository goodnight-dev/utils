# `isSuccessful`

> Test whether a status code is in the 2xx (Successful) class: `true`
> for an integer from 200 to 299, registered or not, and `false` for
> anything else: a fraction, `NaN`, a number outside the range, or,
> from untyped code, a value that is not a number, which it never
> converts. The other four class predicates (`isInformational`,
> `isRedirection`, `isClientError`, and `isServerError`) are the same
> shape with their own bounds, so this note covers them too. This file
> is repo-only — it is never published to npm.

## Chosen implementation

```ts
import { FIRST_SUCCESSFUL, LAST_SUCCESSFUL } from './status-classes';

export function isSuccessful(status: number): boolean {
  return (
    Number.isSafeInteger(status) &&
    status >= FIRST_SUCCESSFUL &&
    status <= LAST_SUCCESSFUL
  );
}
```

Four decisions sit in it.

**Every code in the range, registered or not.** RFC 9110 (section 15)
makes a status code's first digit its class, and has a client treat a
code it does not recognize as the x00 code of its class. So 299 is a
success though no RFC registers it, and `isSuccessful(299)` is `true`.
The predicates do not read the `HttpStatus` table, so they class the
codes it does not name (`isClientError(451)` is `true`), and a bundle
that imports one predicate carries 82 bytes, not the table's 1,017.

**Integers only.** RFC 9110 defines a status code as a three-digit
integer. 250.5 is not one, so it is in no class, and `isSuccessful`
says so. The form this package ports says otherwise
(`Math.trunc(250.5 / 100)` is 2; alternative 7), and so does a range
check on its own (alternative 6). A status read from a response is
always an integer, so the difference shows only for a number that came
from somewhere else, which is when a predicate should not wave it
through.

**The integer check first.** `Number.isSafeInteger` never converts its
argument, so testing it first rejects a non-number from untyped code
(a string, an object, a symbol) before any comparison sees it.
Comparing first (alternative 3) gives the same answer for every
number, and since most statuses fall outside any one class, most of
its calls skip the integer check: it measured 1.05× faster (the median
of ten runs). But a comparison converts what it compares:
`'250' >= 200` is `true`, an object's `valueOf` runs, and a symbol
throws a `TypeError`. The chosen order returns `false` for all three
and runs nothing.
[Principle §1](../../../CONTRIBUTING.md#1-the-safest-most-performant-implementation-wins)
puts correctness across the input domain ahead of a microbenchmark
win, and a predicate that can throw, or run a caller's code, for a
value outside its type is a footgun. The chosen order costs about 5%
to have neither, and nothing safe measured faster: a `typeof` guard in
front of a range-first check (alternative 4) is as safe, but the guard
costs what the integer check costs, and it ties.

**`Number.isSafeInteger`, not `Number.isInteger`.** The same answer
for every number: an integer too large to be safe is outside every
class anyway. It is the form eslint-plugin-unicorn's
`prefer-number-is-safe-integer` asks for, and it ties
`Number.isInteger` (alternative 1), so following the rule costs
nothing here.

The bounds are named constants in the repo-only `status-classes.ts`
([ADR 0004](../../../docs/adr/0004-named-constants.md)), each written
as its derivation from the class's first digit
(`FIRST_SUCCESSFUL = SUCCESSFUL * CODES_PER_CLASS`). tsdown inlines
them, so the built `dist` compares against literals
(`status >= 200 && status <= 299`), and `pnpm bench` inlines them the
same way (`scripts/bench-resolve-hook.mjs`).

## Alternatives considered

Each is runnable in
[`is-successful.alternatives.ts`](./is-successful.alternatives.ts).
The first five agree with the chosen implementation on every number,
which
[`is-successful.alternatives.test.ts`](./is-successful.alternatives.test.ts)
checks over a corpus that includes fractions, `NaN`, and the
infinities; the last two do not.

### 1. `Number.isInteger` in place of `Number.isSafeInteger`

```ts
return (
  Number.isInteger(status) &&
  status >= FIRST_SUCCESSFUL &&
  status <= LAST_SUCCESSFUL
);
```

The same answers at the same speed: a tie over ten runs. Rejected only
because the lint rule prefers the other form and nothing measured says
otherwise.

### 2. The integer check as a bitwise OR

```ts
return (
  (status | 0) === status &&
  status >= FIRST_SUCCESSFUL &&
  status <= LAST_SUCCESSFUL
);
```

`status | 0` cuts `status` to a 32-bit integer, so it equals `status`
only for an integer in that range, and any integer outside it is
outside the class too. It measured 1.06× faster than the chosen form.
Rejected because `|` converts its operand: from untyped code, an
object's `valueOf` runs before the comparison rejects it. It also
needs a lint override (`unicorn/prefer-math-trunc`), and it says less
plainly what it tests.

### 3. The comparisons first, the integer check last

```ts
return (
  status >= FIRST_SUCCESSFUL &&
  status <= LAST_SUCCESSFUL &&
  Number.isSafeInteger(status)
);
```

The fastest correct form. Most statuses fail the first or second
comparison and never reach the integer check. Rejected for what the
comparisons do to a value that is not a number, as the decisions above
describe.

### 4. A `typeof` guard, then the comparisons, then the integer check

```ts
return (
  typeof status === 'number' &&
  status >= FIRST_SUCCESSFUL &&
  status <= LAST_SUCCESSFUL &&
  Number.isSafeInteger(status)
);
```

As safe as the chosen implementation, since a non-number never reaches
a comparison, and like alternative 3, most calls skip the integer
check. But the guard costs what the integer check costs: it ties the
chosen form over ten runs. Rejected as the longer of two equals, with
a test the type checker calls redundant.

### 5. The class by its first digit, after the integer check

```ts
return (
  Number.isSafeInteger(status) &&
  Math.trunc(status / CODES_PER_CLASS) === SUCCESSFUL
);
```

RFC 9110's definition, written out: the class is the hundreds digit.
The same answers, but a division and a truncation in place of two
comparisons, and the chosen form measured 1.13× faster.

### 6. The comparisons alone (disqualified)

```ts
return status >= FIRST_SUCCESSFUL && status <= LAST_SUCCESSFUL;
```

Accepts 250.5, which is not a status code, and, from untyped code, the
string `'250'`. Kept to show what the integer check costs: it measured
1.06× faster than the chosen form.

### 7. The first digit alone: the form this package ports (disqualified)

```ts
return Math.trunc(status / CODES_PER_CLASS) === SUCCESSFUL;
```

The sibling project dubbddb's implementation, which this package
started from. `Math.trunc` drops a fraction, so 250.5 counts as 2xx,
and the division converts a string, so `'250'` does too. Nor does
skipping the integer check make it faster: the division costs more,
and the chosen form measured 1.07× faster.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with
`pnpm bench packages/http/src/is-successful.bench.ts`. The runnable
candidates live in
[`is-successful.alternatives.ts`](./is-successful.alternatives.ts);
their correctness is gated by
[`is-successful.alternatives.test.ts`](./is-successful.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-13, modules loaded natively (no Vite module runner), with
little else on the machine (load average 2.6 to 6.4 on 10 cores, the
benchmark's own included). Each run calls the candidate on every
status in the shared corpus in
[`http.fixtures.ts`](./http.fixtures.ts) (`HTTP_INPUTS`: 56 integers,
every code `HttpStatus` names, each class's unregistered last code,
and four integers in no class), and counts the ones it accepts, so no
call's result goes unused; 8 are 2xx. Higher `hz` (passes over the
corpus per second) is better. Each table is the run nearest the median
of five, in the bench file's task order.

Correct candidates:

| Implementation                                    | hz (ops/s) |    RME | vs. chosen          |
| ------------------------------------------------- | ---------: | -----: | ------------------- |
| **chosen** (safe-integer check, then range)       |  3,291,662 | ±0.05% | —                   |
| range, then safe-integer check (alt. 3)           |  3,433,467 | ±0.05% | 1.04× faster        |
| bitwise OR integer check, then range (alt. 2)     |  3,398,240 | ±0.04% | 1.03× faster        |
| `Number.isInteger`, then range (alt. 1)           |  3,265,009 | ±0.06% | chosen 1.01× faster |
| `typeof` guard, range, then safe-integer (alt. 4) |  3,239,840 | ±0.05% | chosen 1.02× faster |
| safe-integer check, then first digit (alt. 5)     |  2,893,085 | ±0.04% | chosen 1.14× faster |

Reference only (they accept 250.5, so never shipped):

| Implementation                              | hz (ops/s) |    RME | vs. chosen          |
| ------------------------------------------- | ---------: | -----: | ------------------- |
| **chosen** (safe-integer check, then range) |  3,260,595 | ±0.06% | —                   |
| range alone, no integer check (alt. 6)      |  3,406,815 | ±0.06% | 1.04× faster        |
| first digit, no integer check (alt. 7)      |  3,049,490 | ±0.06% | chosen 1.07× faster |

Reading the tables:

- **The gaps are small but hold.** Over five rounds in the file's task
  order and five with it reversed, range-first ran 1.02× to 1.07×
  faster than the chosen form (median 1.05×), the bitwise OR 1.03× to
  1.15× (median 1.06×), and the range alone 1.01× to 1.08× (median
  1.06×). The first digit after the check was 1.03× to 1.16× slower
  (median 1.13×), and the port 1.04× to 1.09× (median 1.07×).
  `Number.isInteger` ran from 1.04× slower to 1.02× faster, and the
  `typeof` guard from 1.05× slower to 1.06× faster, both with medians
  of 1.00×: ties.
- **The integer check is the whole gap.** Leaving it out (alt. 6)
  gains about 6%, and moving it last (alt. 3) wins most of that back,
  because 48 of the 56 statuses fail a comparison before reaching it.
  Every form faster than the chosen one either converts a non-number
  before it rejects it (alts. 2 and 3) or accepts a fraction (alt. 6).
- **Division costs more than the check.** Both first-digit forms
  trail, the port included, though it skips the integer check
  entirely.
- **What it does not buy.** A pass is 56 statuses, so the chosen form
  spends about 5.4 ns on a status, the loop and the count included,
  and range-first about 5.2 ns. Nothing in HTTP handling will show a
  quarter of a nanosecond in a profile. The table says that the safe
  order is cheap, not that the others are worth having.

## Gotchas

- **For a fetch `Response`, `ok` says the same.** The Fetch standard
  defines `response.ok` as a status from 200 to 299, so
  `isSuccessful(response.status)` equals `response.ok`. Use `ok`
  there; `isSuccessful` is for a status held as a number, such as a
  Node response's `statusCode` or a code in a log.
- **0 is no status.** A fetch `Response` for a network error, or an
  opaque one, reports status 0, and every class predicate returns
  `false` for it.
- **The class is not the whole story.** 204 No Content and 205 Reset
  Content are successes with no body to read, and 206 Partial Content
  holds only part of one. Branch on the code when the body matters.
