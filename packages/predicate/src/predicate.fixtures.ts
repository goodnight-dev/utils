// Input corpora for the predicate package's parity checks and benchmarks.
// Repo-only: not re-exported from the barrel, so it never reaches `dist`. Each
// predicate is discriminated by different values, so each has its own corpus.
// `PREDICATE_INPUTS` is the package default that `pnpm new` scaffolds against.

/**
 * A number standing in for any number. The predicates read a number's type,
 * never its value, so the tests and corpora use this one throughout.
 */
export const ANY_NUMBER = 42;

// The long strings: long enough that a benchmark over them measures throughput
// rather than fixed per-call overhead.
const LONG_ASCII_LENGTH = 256;
const LOREM_REPEATS = 8;

/**
 * The corpus a function that `pnpm new` adds to this package is checked and
 * benchmarked against until it has one of its own: the generated parity test
 * and benchmark import it by name. `ASCII_INPUTS` builds on it.
 *
 * @public
 */
export const PREDICATE_INPUTS: readonly string[] = [
  '',
  'hello world',
  'Foo_Bar-123!',
  'the quick brown fox jumps over the lazy dog',
  'café', // non-ASCII near the start (early exit)
  'a mostly ascii sentence that only trips at the very end é', // late exit
  '日本語',
  'foo😀bar', // astral-plane (surrogate pair)
  'a'.repeat(LONG_ASCII_LENGTH), // long all-ASCII, to measure throughput not fixed overhead
  'lorem ipsum dolor sit amet '.repeat(LOREM_REPEATS),
];

/**
 * Mixed-type corpus for `isAsciiString`, which takes `unknown`. The strings
 * above carry the workload: all-ASCII inputs that must be scanned to the end
 * (a long one among them, to measure throughput rather than fixed overhead)
 * and non-ASCII inputs that exit early or late. The non-strings exercise the
 * `typeof` guard. The discriminating inputs are the ones whose string forms are
 * ASCII (`'42'`, `'null'`, `'[object Object]'`, …): a candidate that lets
 * `RegExp#test` convert its argument reports them as ASCII strings.
 */
export const ASCII_INPUTS: readonly unknown[] = [
  ...PREDICATE_INPUTS,
  ANY_NUMBER, // number — its string form `'42'` is ASCII
  true, // boolean — `'true'`
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // `'null'`
  undefined, // `'undefined'`
  Symbol('id'), // symbol — `RegExp#test` would throw on it
  {}, // object — `'[object Object]'`
  ['abc'], // array — `'abc'`
  (): undefined => undefined, // function — its source text
];

/**
 * Mixed-type corpus for `isIterable`, which takes `unknown` rather than a
 * string. It deliberately spans iterable and non-iterable values of both
 * object and primitive types, so the parity check exercises the string edge
 * (where the naive `typeof === 'object'` guard is wrong) and the benchmark,
 * split by kind, shows what each form costs on objects and on primitives.
 */
export const ITERABLE_INPUTS: readonly unknown[] = [
  [0, 1], // array — iterable
  'hello', // string — iterable (the case the object-guard drops)
  '', // empty string — still iterable
  new Map([['a', 1]]), // Map — iterable
  new Set([0, 1]), // Set — iterable
  (function* () {
    /* no-op */
  })(), // generator object — iterable (and its own iterator)
  {
    *[Symbol.iterator](): Generator<never, void, unknown> {
      /* no-op */
    },
  }, // custom iterable
  {}, // plain object — not iterable
  new Date(), // object without Symbol.iterator — not iterable
  (): undefined => undefined, // function — not iterable
  ANY_NUMBER, // number — not iterable
  true, // boolean — not iterable
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not iterable
  undefined, // not iterable
];

/**
 * Mixed-type corpus for `isAsyncIterable`, which takes `unknown`. Async
 * iterables of each shape: an async generator object, a custom async iterable,
 * an object that inherits the method, and a function that carries it, which is
 * where an object-type guard goes wrong. Then what is not async iterable: the
 * synchronous iterables a `for await` loop also accepts (through
 * `Symbol.iterator`), a `Symbol.asyncIterator` that is not a function, other
 * objects, and primitives, which the benchmark, split by kind, measures apart.
 */
export const ASYNC_ITERABLE_INPUTS: readonly unknown[] = [
  (async function* () {
    /* no-op */
  })(), // async generator object — async iterable
  {
    async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
      /* no-op */
    },
  }, // custom async iterable
  Object.create({
    async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
      /* no-op */
    },
  }), // inherits the method — async iterable
  Object.assign((): undefined => undefined, {
    async *[Symbol.asyncIterator](): AsyncGenerator<never, void, unknown> {
      /* no-op */
    },
  }), // function that carries the method — async iterable
  [0, 1], // array — iterable, not async iterable
  'hello', // string — iterable, not async iterable
  new Set([0, 1]), // Set — iterable, not async iterable
  (function* () {
    /* no-op */
  })(), // generator object — iterable, not async iterable
  { [Symbol.asyncIterator]: ANY_NUMBER }, // a member that is not a function
  {}, // plain object — not async iterable
  ANY_NUMBER, // number — not async iterable
  true, // boolean — not async iterable
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not async iterable
  undefined, // not async iterable
];

/**
 * Mixed-type corpus for `isRecord`, which takes `unknown` rather than a string.
 * It deliberately spans record and non-record values of both object and
 * primitive types. The discriminating inputs are the built-in exotics and the
 * class instance: a "record" is a plain object, so anything carrying a
 * prototype other than `Object.prototype` or `null` is excluded, which is where
 * the naive "non-null object that is not an array" guard goes wrong. The class
 * instance in particular separates "is a plain object" from the looser "prints
 * as `[object Object]`". The primitives exercise the `typeof` early exit.
 */
export const RECORD_INPUTS: readonly unknown[] = [
  { a: 1, b: 2 }, // plain object — record
  {}, // empty object — still a record
  { key: undefined }, // object with an undefined value — still a record
  Object.create(null), // null-prototype object — still a record
  new (class Example {
    value = 1;
  })(), // class instance — not a record (custom prototype)
  new Map(), // Map — not a record
  new Set(), // Set — not a record
  new Date(), // Date — not a record
  [], // array — not a record
  (): undefined => undefined, // function — not a record
  'hello', // string primitive — not a record
  ANY_NUMBER, // number primitive — not a record
  true, // boolean primitive — not a record
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not an object — not a record
  undefined, // not an object — not a record
];

/**
 * Mixed-type corpus for `isDefined`, which takes any value. Only `undefined`
 * and `null` should fail. The discriminating inputs are the falsy-but-defined
 * values (`0`, `-0`, `NaN`, `0n`, `''`, `false`): a truthiness check drops
 * them, which is where `filter(Boolean)` goes wrong. The remaining entries
 * cover each other `typeof` result, so no branch of a candidate goes
 * unexercised.
 */
export const DEFINED_INPUTS: readonly unknown[] = [
  undefined, // not defined
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not defined
  0, // falsy number — defined
  -0, // falsy number — defined
  NaN, // falsy number — defined
  0n, // falsy bigint — defined
  '', // falsy string — defined
  false, // falsy boolean — defined
  ANY_NUMBER, // number — defined
  'hello', // string — defined
  true, // boolean — defined
  Symbol('id'), // symbol — defined
  {}, // object — defined
  [], // array — defined
  (): undefined => undefined, // function — defined
];

/**
 * The type guard the `isArrayOf` and `isRecordOf` corpora are checked with: a
 * string.
 *
 * @param item - The element or value to test.
 * @returns `true` when `item` is a string.
 */
export function isString(item: unknown): item is string {
  return typeof item === 'string';
}

/**
 * Returns `value` as it is, typed as `T`. TypeScript narrows a variable
 * declared with a union to the type of its initializer, so a test of how a
 * guard narrows a union starts from the union through this: the compiler
 * checks that the value is a `T`, where an assertion would only claim it.
 *
 * @param value - The value, of a type that `T` takes in.
 * @returns `value`.
 *
 * @typeParam T - The wider type the value is given.
 */
export function widen<T>(value: T): T {
  return value;
}

// The length of the long array and the long record: long enough that a
// benchmark over them measures the loop, not the call.
const LONG_COLLECTION_LENGTH = 1_000;

const LONG_STRINGS: readonly string[] = Array.from(
  { length: LONG_COLLECTION_LENGTH },
  (_, index) => `item ${String(index)}`,
);

const LONG_RECORD: Readonly<Record<string, string>> = Object.fromEntries(
  LONG_STRINGS.map((item) => [item, item]),
);

/**
 * Mixed-type corpus for `isArrayOf`, checked with `isString`. Arrays that pass:
 * empty, short, and long, where the loop is the cost. Arrays that fail at the
 * first, a middle, and the last element, so a candidate's early exit shows.
 * Sparse arrays, whose hole reads as `undefined` and so fails: a check built on
 * `every` skips the hole and passes them, which is where it goes wrong. Then
 * what is not an array: an array-like object, a string, a `Set`, a typed array,
 * and primitives.
 */
export const ARRAY_OF_INPUTS: readonly unknown[] = [
  [], // empty — passes
  ['a'], // one string — passes
  ['a', 'b', 'c'], // short — passes
  LONG_STRINGS, // long — passes, after reading every element
  [ANY_NUMBER, 'a'], // fails at the first element
  ['a', ANY_NUMBER, 'c'], // fails in the middle
  [...LONG_STRINGS, ANY_NUMBER], // fails at the last element
  // eslint-disable-next-line no-sparse-arrays -- the hole is the case under test
  [, 'a'], // a hole first — fails, though `every` skips it
  // eslint-disable-next-line no-sparse-arrays -- the hole is the case under test
  ['a', , 'c'], // a hole in the middle — fails, though `every` skips it
  { 0: 'a', length: 1 }, // array-like object — not an array
  'ab', // string — not an array
  new Set(['a']), // Set — not an array
  new Uint8Array(1), // typed array — not an array
  ANY_NUMBER, // number — not an array
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not an array
  undefined, // not an array
];

/**
 * Mixed-type corpus for `isRecordOf`, checked with `isString`. Records that
 * pass: empty, short, long, and one with a `null` prototype. Records that fail
 * at the first, a middle, and the last value. Then what is not a record, though
 * a looser object test would accept it: an object with another prototype and
 * string values, a `Map`, and a `Date`; and an array and primitives.
 */
export const RECORD_OF_INPUTS: readonly unknown[] = [
  {}, // empty — passes
  { a: 'x' }, // one value — passes
  { a: 'x', b: 'y', c: 'z' }, // short — passes
  LONG_RECORD, // long — passes, after reading every value
  Object.setPrototypeOf({ a: 'x' }, null), // null prototype — passes
  { a: ANY_NUMBER, b: 'y' }, // fails at the first value
  { a: 'x', b: ANY_NUMBER, c: 'z' }, // fails in the middle
  { ...LONG_RECORD, last: ANY_NUMBER }, // fails at the last value
  Object.setPrototypeOf({ a: 'x' }, {}), // another prototype — not a record, though its values are strings
  new Map([['a', 'x']]), // Map — not a record
  new Date(0), // Date — not a record
  ['x'], // array — not a record
  'x', // string — not a record
  ANY_NUMBER, // number — not a record
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not a record
  undefined, // not a record
];

/**
 * The allowed list the `isOneOf` corpus is checked against: a few literals, as
 * a call usually passes, with `0` and `NaN`, where `includes` parts from `===`
 * (`NaN` matches `NaN`) and from `Object.is` (`-0` matches `0`).
 */
export const ONE_OF_ALLOWED: readonly unknown[] = [
  'fast',
  'safe',
  ANY_NUMBER,
  0,
  NaN,
];

/** A long allowed list, for the benchmark of a check that builds a `Set`. */
export const LONG_ONE_OF_ALLOWED: readonly unknown[] = LONG_STRINGS;

/**
 * Mixed-type corpus for `isOneOf` against `ONE_OF_ALLOWED`. The allowed values
 * themselves; `-0` and `NaN`, which a check built on `Object.is` or on
 * `indexOf` gets wrong; then values that are not allowed: other strings, an
 * array that holds an allowed value, a symbol, and other primitives.
 */
export const ONE_OF_INPUTS: readonly unknown[] = [
  'fast', // allowed
  'safe', // allowed
  ANY_NUMBER, // allowed
  0, // allowed
  -0, // allowed, as `0`
  NaN, // allowed, as `NaN`
  'slow', // not allowed
  '', // not allowed
  'item 999', // not allowed here; the last of the long list
  1, // not allowed
  ['fast'], // array — not allowed
  Symbol('fast'), // symbol — not allowed
  true, // not allowed
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not allowed
  undefined, // not allowed
];

/**
 * The object the `isKeyOf` corpus is checked against: two named keys, a
 * numeric key, and a key that is not enumerable, which `Object.keys` leaves out
 * though the object has it.
 */
export const KEY_OF_OBJECT: Readonly<Record<string, number>> =
  Object.defineProperty({ 1: 1, daily: 10, weekly: ANY_NUMBER }, 'hidden', {
    enumerable: false,
    value: 0,
  });

/**
 * Mixed-type corpus for `isKeyOf` against `KEY_OF_OBJECT`. Its own keys, the
 * numeric one as a string and the one that is not enumerable among them; then
 * names the object only inherits, which the `in` operator accepts; then names
 * it does not have, a number, a symbol, and other values.
 */
export const KEY_OF_INPUTS: readonly unknown[] = [
  'daily', // own key
  'weekly', // own key
  '1', // own numeric key, as a string
  'hidden', // own key, not enumerable
  'toString', // inherited — not its own
  'constructor', // inherited — not its own
  '__proto__', // inherited accessor — not its own
  'monthly', // not a key
  '', // not a key
  1, // a number — only a string passes
  Symbol('daily'), // a symbol — only a string passes
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not a key
  undefined, // not a key
];

/**
 * The code the `isErrorWithCode` corpus is checked against, as a call passes
 * it: the code of a file that is not there.
 */
export const ERROR_CODE = 'ENOENT';

/**
 * Mixed-type corpus for `isErrorWithCode` against `ERROR_CODE`. Errors that
 * carry a string code, as a runtime's do, that one among them; an error whose
 * prototype chain skips `Error.prototype`, as one from another realm (a `vm`
 * context, an iframe) does, which `instanceof Error` misses; an error with a
 * tag of its own, which a check of the `toString` tag misses. Then errors
 * without a string code, and objects that are not errors though they look like
 * one: one that spoofs the tag, one made from `Error.prototype` alone, a proxy
 * of an error, and plain objects that carry a code.
 */
export const ERROR_WITH_CODE_INPUTS: readonly unknown[] = [
  Object.assign(new Error('ENOENT: no such file or directory'), {
    code: 'ENOENT',
    path: '/missing',
    syscall: 'open',
  }), // the code checked for
  Object.assign(new TypeError('The "path" argument must be of type string'), {
    code: 'ERR_INVALID_ARG_TYPE',
  }), // another code
  Object.assign(new RangeError('The value is out of range'), {
    code: 'ERR_OUT_OF_RANGE',
  }), // another code
  Object.setPrototypeOf(
    Object.assign(new Error('made in another realm'), { code: 'ENOENT' }),
    Object.prototype,
  ), // skips `Error.prototype`, as another realm's error does
  Object.defineProperty(
    Object.assign(new Error('tagged'), { code: 'ENOENT' }),
    Symbol.toStringTag,
    { value: 'TaggedError' },
  ), // a tag of its own
  new Error('no code'), // no code
  Object.assign(new Error('a numeric code'), { code: ANY_NUMBER }), // a code that is not a string
  new SyntaxError('Unexpected end of JSON input'), // no code
  {
    code: 'ENOENT',
    message: 'spoofed',
    name: 'Error',
    [Symbol.toStringTag]: 'Error',
  }, // spoofs the tag — not an error
  Object.assign(Object.create(Error.prototype), { code: 'ENOENT' }), // `Error.prototype` alone — not an error
  new Proxy(Object.assign(new Error('proxied'), { code: 'ENOENT' }), {}), // a proxy — not an error
  { code: 'ENOENT' }, // carries a code — not an error
  { code: 'ENOENT', message: 'shaped like one', name: 'Error' }, // shaped like one — not an error
  'ENOENT', // a string — not an error
  ANY_NUMBER, // a number — not an error
  // eslint-disable-next-line unicorn/no-null -- null is one of the corpus inputs
  null, // not an error
  undefined, // not an error
];
