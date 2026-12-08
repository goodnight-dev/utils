# @goodnight-dev/string

String utilities — part of the
[`@goodnight-dev/utils`](https://github.com/goodnight-dev/utils)
suite.

Strict, modern, ESM-only TypeScript. Fully typed, tree-shakable, zero
runtime dependencies.

[![npm](https://img.shields.io/npm/v/@goodnight-dev/string)](https://www.npmjs.com/package/@goodnight-dev/string)
[![CI](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml/badge.svg)](https://github.com/goodnight-dev/utils/actions/workflows/ci.yml)
[![docs](https://img.shields.io/badge/docs-online-blue)](https://goodnight-dev.github.io/utils/)

## Install

```sh
# via pnpm
pnpm add @goodnight-dev/string
# or via npm
npm install @goodnight-dev/string
# or via yarn
yarn add @goodnight-dev/string
```

## Usage

```ts
import {
  camelCase,
  capitalize,
  kebabCase,
  snakeCase,
  tokenize,
} from '@goodnight-dev/string';

capitalize('hELLO'); // => 'Hello'
camelCase('foo-bar baz'); // => 'fooBarBaz'
snakeCase('fooBar baz'); // => 'foo_bar_baz'
kebabCase('fooBar baz'); // => 'foo-bar-baz'
tokenize('  foo   bar  '); // => ['foo', 'bar']
```

The same utilities are available through the umbrella package, if
you'd rather depend on one thing:

```ts
import { capitalize } from '@goodnight-dev/utils/string';
import { capitalize } from '@goodnight-dev/utils';
```

## API

### `camelCase(value: string): string`

Converts a string to camelCase. Any run of non-alphanumeric characters
is a word boundary — space, hyphen, and underscore as well as
arbitrary punctuation — and those characters are dropped from the
output. Unicode-correct: both word detection and casing use Unicode
semantics, not ASCII-only bit math. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/string/src/camel-case.md)
for the alternatives considered and why this approach was chosen.

### `capitalize(value: string): string`

Uppercases the first character and lowercases the rest. The first
character is a full Unicode code point, so a cased letter outside the
Basic Multilingual Plane (Deseret, Osage, Adlam, …) is capitalized
too. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/string/src/capitalize.md)
for the alternatives considered and why this approach was chosen.

### `kebabCase(value: string): string`

Converts a string to kebab-case: words are lowercased and joined with
single hyphens. Word boundaries are non-alphanumeric runs **and**
camelHumps, so `kebabCase('fooBar')` is `'foo-bar'` and
`kebabCase('XMLHttpRequest')` is `'xml-http-request'`.
Unicode-correct, and shares its word-splitting engine with
`snakeCase`. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/string/src/kebab-case.md)
for the alternatives considered and why this approach was chosen.

### `snakeCase(value: string): string`

Converts a string to snake_case: words are lowercased and joined with
single underscores. Word boundaries are non-alphanumeric runs **and**
camelHumps, so `snakeCase('fooBar')` is `'foo_bar'` and
`snakeCase('XMLHttpRequest')` is `'xml_http_request'`.
Unicode-correct, and the inverse of `camelCase` with hump splitting
added. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/string/src/snake-case.md)
for the alternatives considered and why this approach was chosen.

### `tokenize(value: string, options?: TokenizeOptions): string[]`

Splits a string into an array of non-empty tokens. By default it
splits on runs of Unicode whitespace, so leading, trailing, and
repeated whitespace never produce empty tokens and an empty or
whitespace-only string yields `[]`. Pass `{ separator }` to split on a
literal string instead — matched literally, never compiled as a
regular expression, so there is no caller-supplied-regex (ReDoS)
surface — with empty tokens still dropped. A `''` separator splits
into code points without breaking a surrogate pair. See the
[implementation notes](https://github.com/goodnight-dev/utils/blob/main/packages/string/src/tokenize.md)
for the alternatives considered and why this approach was chosen.

## License

[MIT](./LICENSE) © Ian Goodnight
