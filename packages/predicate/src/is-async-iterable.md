# `isAsyncIterable`

> Test whether a value has a `Symbol.asyncIterator` method, the method
> a `for await` loop looks for first. `true` for async generator
> objects and any object that implements the async iteration protocol;
> `false` for synchronous iterables, other objects, primitives,
> `null`, and `undefined`. This file is repo-only — it is never
> published to npm.

## Chosen implementation

```ts
export function isAsyncIterable(
  value: unknown,
): value is AsyncIterable<unknown> {
  if (value === null || value === undefined) {
    return false;
  }
  const target: object =
    typeof value === 'object' || typeof value === 'function'
      ? value
      : new Object(value);
  const members: AsyncIteratorMember = target;
  return typeof members[Symbol.asyncIterator] === 'function';
}
```

Three decisions shape it.

**The question `for await` asks.** A `for await` loop reads its
source's `Symbol.asyncIterator` member, through the prototype chain
and, for a primitive, through the primitive's wrapper object.
`isAsyncIterable` is `true` exactly when that read finds a function.
It never calls the method, so it says nothing about what an iteration
would yield. It parts from the loop in two places, both on purpose. A
synchronous iterable is `false`, though the loop accepts it through
`Symbol.iterator`, awaiting each item: a caller asks this question to
tell the two kinds apart. And a `Symbol.asyncIterator` that is not a
function is `false`, where the loop throws a `TypeError`.

**No type assertion.** `isIterable` reads its symbol through `as`.
This guard passes the value through two annotated locals instead:
`object`, which an object, a function, and a wrapper all are, and then
an interface whose one member is optional, which TypeScript lets any
`object` take. The JavaScript is the same as with an assertion; the
difference is that nothing the checker cannot prove is asserted.

**A primitive is read through its wrapper.** For a string, a number, a
boolean, a symbol, or a bigint, the member is read off
`new Object(value)`, the wrapper `for await` reads through too.
Reading it straight off the primitive (alternative 1) gives the same
answers at about half the speed on primitives (see Benchmarks). An
object or a function is read as it is, which saves the call that
`Object(value)` makes for every value (alternative 2).

## Alternatives considered

### 1. Read the member off any value but `null` and `undefined`

```ts
if (value === null || value === undefined) {
  return false;
}
const members: AsyncIteratorMember = value;
return typeof members[Symbol.asyncIterator] === 'function';
```

The shortest correct form, and the first one written: TypeScript lets
any value but `null` and `undefined` take the all-optional shape, so
it needs no wrapper and no assertion. It agrees with the chosen
implementation across the corpus. Rejected on speed: V8 reads a member
off a primitive through a slower path than off an object, and the gap
grows once the call site has seen values of many shapes, which a guard
over `unknown` does. It ties the chosen form on objects and loses on
primitives (see Benchmarks).

### 2. `Object(value)` for every value

```ts
return typeof Object(value)[Symbol.asyncIterator] === 'function';
```

Correct without a guard: `Object(null)` and `Object(undefined)` are a
fresh `{}`, and a primitive becomes its wrapper. It agrees with the
chosen implementation across the corpus. Rejected because the call
costs more than it saves on an object, and `null` and `undefined` each
allocate an object to answer `false`. It also returns `any`, so
reading the member needs a directive in place of the checker.
Benchmarked below.

### 3. Objects and functions only

```ts
if (
  typeof value !== 'function' &&
  (typeof value !== 'object' || value === null)
) {
  return false;
}
```

The fastest form, and right for every built-in value: no primitive's
prototype has an async iterator. **Disqualified** all the same. A
method added to a built-in prototype, as a polyfill might add one,
makes a primitive async iterable to `for await`, and this form still
says `false`.
[`is-async-iterable.alternatives.test.ts`](./is-async-iterable.alternatives.test.ts)
adds one to `String.prototype` and shows the divergence. Benchmarked
for reference only.

### 4. Object-type guard with `in`

```ts
return (
  typeof value === 'object' &&
  value !== null &&
  Symbol.asyncIterator in value &&
  typeof value[Symbol.asyncIterator] === 'function'
);
```

No assertion and no wrapper, through TypeScript's narrowing of `in`.
**Disqualified**: a function that carries the method is async
iterable, and `for await` drives it, but `typeof` calls it a
`'function'`. The parity test shows the divergence. Kept as the
cautionary example, never a candidate.

### 5. A type assertion on the read, as `isIterable` has

```ts
return (
  value !== null &&
  value !== undefined &&
  typeof (value as AsyncIteratorMember)[Symbol.asyncIterator] ===
    'function'
);
```

Compiles to the same JavaScript as alternative 1, so it is not
benchmarked. Rejected for the assertion, which the annotated locals
make unnecessary.

## Where it lives

`@goodnight-dev/async` has its own guard, internal to that package. It
takes the package's union of iterables, which already rules out `null`
and `undefined`, so it reads the member with no check before it, and
the sequence functions call it once per call. It stays there, and the
two are not one definition:

- No leaf depends on another, at run time or at build time. As a
  runtime dependency, this package would end `async`'s zero-dependency
  status, and every release here would move `async` as well.
- Inlined into `async`'s build through a development dependency, it
  builds cleanly, but Changesets plans `async` as `none` whenever this
  package is bumped. A later fix here would reach `async`'s published
  copy only when `async` released for some other reason, and nothing
  would prompt that release.
- `async`'s narrower guard is the faster one where it is used. Over
  `async`'s own corpus, which holds only objects (arrays, a `Set`, and
  generators), it measured 1.44× faster than this one, about 2.4 ns a
  call against 3.4 ns (medians of six runs, three in each task order,
  under the same load), since its type lets it skip the `null`,
  `undefined`, and `typeof` tests. The sequence functions call it once
  per call, so neither cost shows beside the steps themselves.

## Benchmarks

Evidence for the claims above — not a guarantee. Microbenchmarks are
noisy and environment-specific; what these numbers substantiate is the
_relative_ ordering. Regenerate with `pnpm bench`. The runnable
candidates live in
[`is-async-iterable.alternatives.ts`](./is-async-iterable.alternatives.ts);
their correctness is gated by
[`is-async-iterable.alternatives.test.ts`](./is-async-iterable.alternatives.test.ts).

Environment: Node 26.13.1, Apple M1 Max, macOS 26.6.2 (arm64),
2026-12-21, modules loaded natively (no Vite module runner), over
`ASYNC_ITERABLE_INPUTS` in
[`predicate.fixtures.ts`](./predicate.fixtures.ts) and its objects and
primitives taken apart. Other work kept the load average between 15
and 55, and single runs varied by up to ±20%, so each figure is the
median of ten runs of the bench file, five in each task order. Higher
`hz` (passes over the inputs per second) is better.

Over the corpus:

| Implementation                      | hz (median) | vs. chosen          |
| ----------------------------------- | ----------: | ------------------- |
| **chosen** (wrapper for primitives) |   5,346,905 | —                   |
| `Object(value)` for every value     |   4,677,686 | chosen 1.14× faster |
| direct read off every value         |   4,257,164 | chosen 1.26× faster |

Over its objects (the async iterables, the synchronous iterables, and
the other objects):

| Implementation                      | hz (median) | vs. chosen               |
| ----------------------------------- | ----------: | ------------------------ |
| direct read off every value         |   9,029,957 | 1.07× faster than chosen |
| **chosen** (wrapper for primitives) |   8,422,914 | —                        |
| `Object(value)` for every value     |   7,614,431 | chosen 1.11× faster      |

Over its primitives (a string, a number, a boolean):

| Implementation                      | hz (median) | vs. chosen               |
| ----------------------------------- | ----------: | ------------------------ |
| `Object(value)` for every value     |  19,004,250 | 1.21× faster than chosen |
| **chosen** (wrapper for primitives) |  15,730,246 | —                        |
| direct read off every value         |   7,967,601 | chosen 1.97× faster      |

For reference only, the disqualified objects-only form over the
corpus: 6,953,965 `hz` against the chosen form's 5,294,408 in the same
runs, 1.31× faster, because it reads no primitive at all.

Reading the tables:

- Over the corpus, which mixes kinds as a guard over `unknown` sees
  them, the chosen form is the fastest correct one. It reads an object
  as the direct read does, within 7%, and a primitive through the
  wrapper as `Object(value)` does, within 21%, so it beats both on the
  mix.
- On objects alone, the direct read is ahead by the chosen form's
  `typeof` tests, and `Object(value)` is behind by its call.
- On primitives alone, `Object(value)` is ahead by the same `typeof`
  tests, and the direct read is about half as fast: reading the member
  off the wrapper is the faster path in V8. Timed by hand, outside the
  benchmark, the direct read lost by as much as eight times once its
  call site had already seen many shapes of object.

## Gotchas

- **Synchronous iterables are `false`**, arrays and strings included,
  though `for await` accepts them by falling back to
  `Symbol.iterator`. Use `isIterable` for those.
- A `Symbol.asyncIterator` that is **not a function** is `false`;
  `for await` would throw a `TypeError` on it.
- This is a **structural** check: it confirms a callable
  `Symbol.asyncIterator`, but does not call it or check what it
  returns.
- A method on the **prototype chain** counts, as it does for
  `for await`: an object created from an async iterable prototype
  passes, and so does a primitive whose built-in prototype has been
  given the method.
