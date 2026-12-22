/**
 * The shape an object is read through. Every member is optional, so TypeScript
 * lets any `object` take this type without a type assertion.
 */
interface AsyncIteratorMember {
  readonly [Symbol.asyncIterator]?: unknown;
}

/**
 * Test whether a value is async iterable: whether it has a
 * `Symbol.asyncIterator` method, the method a `for await` loop looks for first.
 * Async generator objects qualify, and so does any object that implements the
 * async iteration protocol. Arrays, strings, and other synchronous iterables do
 * not, though `for await` accepts them too by falling back to
 * `Symbol.iterator`.
 *
 * @param value - The value to test.
 * @returns `true` when `value[Symbol.asyncIterator]` is a function; `false`
 * otherwise, `null` and `undefined` included. As a type guard, a `true` result
 * narrows `value` to `AsyncIterable<unknown>`, so it can be driven with
 * `for await` without a cast, and a union of iterables narrows to its async
 * member.
 *
 * @example
 * ```ts
 * isAsyncIterable((async function* () {})()) // => true
 * isAsyncIterable({ async *[Symbol.asyncIterator]() {} }) // => true
 * isAsyncIterable([1, 2, 3]) // => false: iterable, but not async iterable
 * isAsyncIterable('hello') // => false
 * isAsyncIterable(null) // => false
 * ```
 */
export function isAsyncIterable(
  value: unknown,
): value is AsyncIterable<unknown> {
  if (value === null || value === undefined) {
    return false;
  }
  // A primitive is read through its wrapper, as `for await` reads it: V8 reads
  // the member off the wrapper about twice as fast as off the primitive itself.
  // An object is read as it is. See Benchmarks in is-async-iterable.md.
  const target: object =
    typeof value === 'object' || typeof value === 'function'
      ? value
      : new Object(value);
  const members: AsyncIteratorMember = target;
  return typeof members[Symbol.asyncIterator] === 'function';
}
