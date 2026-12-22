import { test } from 'vitest';

import { isAsyncIterable } from './is-async-iterable';
import {
  isAsyncIterableDirectRead,
  isAsyncIterableObjectCoerce,
  isAsyncIterableObjectsOnly,
} from './is-async-iterable.alternatives';
import { ASYNC_ITERABLE_INPUTS } from './predicate.fixtures';

// Evidence for the claims in is-async-iterable.md. Run with `pnpm bench`. Not a
// CI gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-async-iterable.alternatives.test.ts.

type Guard = (value: unknown) => boolean;

// The corpus split by kind, to show where each form spends its time: the forms
// differ on primitives, where V8 reads a member off a wrapper faster than off
// the primitive itself.
const OBJECT_INPUTS = ASYNC_ITERABLE_INPUTS.filter(
  (input) =>
    typeof input === 'function' ||
    (typeof input === 'object' && input !== null),
);
const PRIMITIVE_INPUTS = ASYNC_ITERABLE_INPUTS.filter(
  (input) =>
    input !== null &&
    input !== undefined &&
    typeof input !== 'function' &&
    typeof input !== 'object',
);

function run(inputs: readonly unknown[], isAccepted: Guard): () => void {
  return () => {
    for (const input of inputs) {
      isAccepted(input);
    }
  };
}

for (const [label, inputs] of [
  ['the corpus', ASYNC_ITERABLE_INPUTS],
  ['objects', OBJECT_INPUTS],
  ['primitives', PRIMITIVE_INPUTS],
] as const) {
  test(`isAsyncIterable — correct candidates, over ${label}`, async ({
    bench,
  }) => {
    await bench.compare(
      bench('isAsyncIterable (chosen)', run(inputs, isAsyncIterable)),
      bench('direct read', run(inputs, isAsyncIterableDirectRead)),
      bench('Object(value)', run(inputs, isAsyncIterableObjectCoerce)),
    );
  });
}

test('isAsyncIterable — reference only (wrong on a patched prototype, never shipped)', async ({
  bench,
}) => {
  await bench.compare(
    bench(
      'isAsyncIterable (chosen)',
      run(ASYNC_ITERABLE_INPUTS, isAsyncIterable),
    ),
    bench(
      'objects only',
      run(ASYNC_ITERABLE_INPUTS, isAsyncIterableObjectsOnly),
    ),
  );
});
