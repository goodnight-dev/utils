# @goodnight-dev/string

## 0.7.2

### Patch Changes

- 40f454b: The doc comments that the built modules and their declarations carry
  name each generic function's type parameters and what `inSequence`
  yields, and give the internal helpers their parameters, results, and
  examples; a sentence in `kebabCase`'s and one in `runProcess`'s now
  start with a capital. The code is the same as in the previous release.

## 0.7.1

### Patch Changes

- 49eea14: `snakeCase` and `kebabCase` pass their word-start test one options
  object in place of five arguments, and `camelCase` gives one of its
  variables a name of its own. The built code changes; results and speed
  do not.

## 0.7.0

### Minor Changes

- 40c3b87: Require Node 24 or later: `engines.node` is now `>=24`, and CI no
  longer tests Node 22, which reaches end of life on 2027-04-30. The
  built code is the same as in the previous release.

## 0.6.2

### Patch Changes

- 3e74d88: Mark `TokenizeOptions.separator` as `readonly`. `tokenize` never mutated its
  options; the type now says so. No runtime change.

## 0.6.1

### Patch Changes

- c4da5c1: Fix `capitalize` skipping a first letter outside the Basic Multilingual Plane.
  It read the first character with `charAt(0)`, which returns one UTF-16 code unit
  — only half of a surrogate pair — so cased letters above U+FFFF (Deseret, Osage,
  Adlam, and others) were never uppercased: `capitalize('𐐼𐐯𐑅𐐨𐑉𐐯𐐻')` returned its
  input unchanged. The first character is now a full code point. Results for ASCII
  and all other Basic Multilingual Plane input are unchanged.

## 0.6.0

### Minor Changes

- 6786aad: Add `tokenize`, which splits a string into an array of non-empty tokens. By
  default it splits on runs of Unicode whitespace, dropping the empty tokens that
  leading, trailing, and repeated whitespace would produce, so an empty or
  whitespace-only string yields `[]`. An optional `separator` splits on a literal
  string instead — matched literally, never compiled as a regular expression, so
  there is no caller-supplied-regex surface — with empty tokens still dropped; a
  `''` separator splits into code points without breaking a surrogate pair.

## 0.5.0

### Minor Changes

- fa8f1d6: Add `kebabCase`, which converts a string to kebab-case: words are lowercased and
  joined with single hyphens, with non-alphanumeric runs and camelHumps as word
  boundaries (`kebabCase('fooBar')` is `'foo-bar'` and
  `kebabCase('XMLHttpRequest')` is `'xml-http-request'`). Word detection and
  casing are Unicode-correct. It shares its word-splitting engine with
  `snakeCase`, which is refactored onto the same engine with no change in
  behaviour.

## 0.4.0

### Minor Changes

- 7ce9822: Raise the minimum supported Node.js to `>=22`. Node 20 reached
  end-of-life on 2026-04-30, so these packages are now built and tested only on
  Node 22, 24, and 26.

## 0.3.0

### Minor Changes

- b0d75c7: Add `snakeCase`. Converts a string to snake_case: words are
  lowercased and joined with single underscores. Word boundaries are
  non-alphanumeric runs as well as camelHumps and acronym tails, so
  `snakeCase('fooBar')` is `'foo_bar'` and `snakeCase('XMLHttpRequest')` is
  `'xml_http_request'`. Unicode-correct, the inverse of `camelCase` with hump
  splitting added.

## 0.2.1

### Patch Changes

- f17c743: Export `camelCase` from the package entry point. It was added in
  `0.2.0` but never re-exported from the barrel, so it was not importable from
  the published package; this release makes it reachable. Also drops the Unicode
  classification regex for all ASCII input as a small performance refinement,
  and adds an entry-point test that fails the build if a function is implemented
  but not exported.

## 0.2.0

### Minor Changes

- 135d246: Adds a `camelCase` string utility.

## 0.1.0

### Minor Changes

- 89591ac: Initial bootstrapping and publishing flow.
