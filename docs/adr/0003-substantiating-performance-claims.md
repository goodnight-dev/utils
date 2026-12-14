# 3. Substantiating performance claims with benchmarks

- **Status:** Accepted
- **Date:** 2026-06-21

## Context

[Principle §1](../../CONTRIBUTING.md#1-the-safest-most-performant-implementation-wins)
commits every function to being "the safest **and most performant**"
implementation, and instructs the author to "measure, then write down
the reasoning." Until now there was no apparatus for the measuring:
the per-function notes assert relative performance ("slower on every
call," "fastest variant measured by a wide margin") without evidence.
For a repository whose product is craftsmanship, an unsubstantiated
"most performant" is the weakest claim in it.

The obvious move — a CI check that fails when our implementation is
not the fastest — is a trap. Microbenchmarks on shared CI runners are
noisy (virtualized CPUs, JIT warmup, GC, neighbor load), routinely
vary by 2–3× run to run, and the Node 22/24/26 matrix ranks
implementations differently. A "must be fastest" gate either flakes
constantly or is loosened until meaningless. We also cannot honestly
prove "fastest possible" — only "fastest among the alternatives we
considered."

## Decision

Treat benchmarks as **reproducible evidence, not a CI gate.**

1. **Rejected alternatives are checked in as runnable code** —
   `<name>.alternatives.ts`, repo-only (never re-exported from the
   barrel, never in `dist`). The chosen implementation in `<name>.ts`
   stays the single source of truth; the alternatives exist only for
   comparison.
2. **Correctness is the gate, speed is the table.**
   `<name>.alternatives.test.ts` asserts that every benchmarked
   alternative produces identical output to the chosen implementation
   across a shared input corpus. A faster-but-incorrect implementation
   is _disqualified_, not chosen — and that disqualification is itself
   a test. This runs in `pnpm check`.
3. **Benchmarks run on demand** via `pnpm bench` (Vitest's `bench`
   API, backed by tinybench), reusing the existing test harness — no
   new runner. Since 2026-12-04 they load modules natively rather than
   through Vite's module runner; see the
   [amendment](#amendment-native-module-loading-2026-12-04).
4. **Results are snapshotted into the notes.** Each `<name>.md`
   carries a _Benchmarks_ section with the results table, an
   environment stamp (Node version, CPU, OS, date), and the
   `pnpm bench` command to regenerate it. The numbers are relative
   evidence for a recorded environment, not portable guarantees.

The pilot is
[`camel-case.md`](../../packages/string/src/camel-case.md); the
walkthrough is
[Benchmarking a function](../recipes/benchmarking-a-function.md).

## Alternatives considered

- **A CI performance gate** ("ours must be fastest," or "within X% of
  fastest"). Rejected: microbenchmark noise across shared runners and
  the Node matrix makes it flaky or meaningless, and it erodes trust
  in CI.
- **CodSpeed** (instruction-count simulation, deterministic and
  flake-free). A genuinely viable way to gate on regressions in CI
  without wall-clock noise. Deferred — it adds an external service and
  setup, and is not needed until there is demand for an enforced gate.
  Revisit then.
- **A standalone runner** (Benchmark.js, mitata). mitata in particular
  produces lower-overhead, more precise numbers. Rejected for now to
  reuse the Vitest harness rather than introduce a second run path;
  revisit if tinybench's precision proves insufficient for a real
  decision.
- **Prose-only claims** (the status quo). Rejected: it is exactly the
  unsubstantiated assertion this ADR exists to remove.

## Consequences

- Claims become reproducible: anyone can run `pnpm bench` and
  re-derive the ordering for their own environment.
- Speed never blocks a merge; **correctness (parity) does** — a fast,
  wrong alternative fails `pnpm check`.
- Checked-in alternatives carry maintenance cost: they are kept
  correct by the parity test, and the snapshotted numbers must be
  regenerated when the chosen implementation changes. Accepted — the
  rigor is the point of the repository.
- Principle §1's wording is softened from "most performant" to "the
  fastest of the correct alternatives we measured," which is what the
  evidence supports.
- If an enforced, flake-free regression gate is ever wanted, adopt
  CodSpeed and revisit this decision.

## Amendment: native module loading (2026-12-04)

Vitest runs Node tests through Vite's module runner, which wraps every
module export in a getter. A benchmark therefore measured a getter
call on each use of an imported binding in its hot loop: the corpus,
the function under test, and calls between shipped modules
(`kebabCase` and `snakeCase` into `toDelimitedCase`), which a
consumer's bundle never pays. Vitest 5 began warning about this for
six of the nine benchmark files. Running the same benchmarks natively
raised throughput by up to 27% (`isRecord`), and by different amounts
for different candidates, so the snapshotted ratios were skewed.

`pnpm bench` now runs with `vitest.bench.config.ts`, which sets
`experimental.viteModuleRunner: false` so Node imports the TypeScript
sources directly, stripping the types itself. This repository's
relative imports are extensionless, which native resolution rejects,
so the config also preloads `scripts/bench-resolve-hook.mjs`: a
resolve hook that retries a relative, extensionless import from a
`.ts` file with `.ts` appended. Every snapshotted table was
regenerated under this setup.

Alternatives considered:

- **Suppress the warning** (`benchmark.suppressExportGetterWarnings`).
  Hides the overhead without removing it.
- **Copy imports into locals in each bench file.** Cannot reach calls
  between shipped modules.
- **Benchmark the built `dist`.** The alternatives are not built, so
  the chosen implementation and its rivals would be measured from
  different kinds of artifact.
- **Explicit `.ts` extensions on every import.** Would make the hook
  unnecessary, but rewrites every source file and template to fix a
  benchmark-only problem.

Consequences:

- `pnpm bench` needs Node 22.18 or later, for native type stripping
  and `module.registerHooks`. `.nvmrc` pins Node 26.
- `experimental.viteModuleRunner` is an experimental Vitest option. It
  affects only `pnpm bench`, which CI does not run; `pnpm test` and
  `pnpm check` keep the module runner.
- Tracked in [#94](https://github.com/goodnight-dev/utils/issues/94).

## Amendment: named constants in benchmarks (2026-12-06)

[ADR 0004](./0004-named-constants.md) named the character codes the
string scanners compare against, in a repo-only `code-points.ts` that
the scanners import. tsdown inlines those imports, so the shipped
bundle compares against literals as before. Run natively, though, each
use of an imported constant is a load that V8 does not fold. Measured
side by side with the literal versions, `tokenize` ran 16% slower and
`camelCase` 6% slower: enough to turn `tokenize`'s 1.08× lead over
`split(/\s+/)` + filter into a loss.

`scripts/bench-resolve-hook.mjs` therefore gains a load hook that does
what tsdown does. In a `.ts` module that imports from `./code-points`,
it drops the import and writes each value in place of its name. Each
rewritten module was compared with `main`'s literal source: once
comments and formatting are set aside, they differ only in hex versus
decimal spellings of the same numbers and in `code < 128` versus the
equivalent `code <= 127`. The benchmarks run the same comparisons as
before, so the snapshotted tables stand without regeneration.

Alternatives considered:

- **Splice the declarations into each importing module.** V8 can fold
  a constant declared in the module that reads it, and one quiet run
  matched the literals. But in six later runs, with other load on the
  machine, `tokenize` fell to the imported-constant speed in three
  while its rivals moved by under 8%. Inlined values leave V8 nothing
  to fold.
- **Declare the constants in each module that reads them.** Needs no
  hook, at the cost of about 50 repeated declarations, and leaves the
  same dependence on V8's fold.
- **Accept the cost.** The tables would understate the shipped speed
  of the case converters and `tokenize` by up to 16%, and `tokenize`'s
  would rank its rivals ahead of it.

Consequences:

- `code-points.ts` must hold only `export const` numbers. The hook
  evaluates the module and throws if an imported name is not a number.
- The hook knows only `./code-points`. A module of constants under any
  other name that a hot loop reads needs the hook widened, or the
  benchmarks will understate the functions that read it. (Widened on
  2026-12-13 to the http package's `status-classes.ts`, the bounds its
  status-class predicates compare against.)
- The rewrite is textual: it replaces every reference to an imported
  name that is not a property access. `no-shadow` keeps any other
  binding from sharing the name.
