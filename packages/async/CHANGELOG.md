# @goodnight-dev/async

## 0.2.1

### Patch Changes

- 40f454b: The doc comments that the built modules and their declarations carry
  name each generic function's type parameters and what `inSequence`
  yields, and give the internal helpers their parameters, results, and
  examples; a sentence in `kebabCase`'s and one in `runProcess`'s now
  start with a capital. The code is the same as in the previous release.

## 0.2.0

### Minor Changes

- 40c3b87: Require Node 24 or later: `engines.node` is now `>=24`, and CI no
  longer tests Node 22, which reaches end of life on 2027-04-30. The
  built code is the same as in the previous release.

## 0.1.0

### Minor Changes

- 0425534: Add `@goodnight-dev/async`, for async work that must run one step at a
  time: `forEachInSequence` (runs a step on each item for its effect),
  `mapInSequence` (resolves to the steps' results, in order), and
  `inSequence` (an async generator of the results, for a `for await`
  loop). Each takes an iterable or an async iterable and a step called
  with each item and its index, starts each step only after the one
  before it settles, pulls items lazily, and stops at the first failure,
  closing the source. Leaving a `for await` loop over `inSequence` early
  closes the source too. The package stays out of the
  `@goodnight-dev/utils` umbrella until its own 1.0.0.
