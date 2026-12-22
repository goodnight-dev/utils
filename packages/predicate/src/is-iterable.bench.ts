import { test } from 'vitest';

import { isIterable } from './is-iterable';
import {
  isIterableDirectRead,
  isIterableObjectCoerce,
} from './is-iterable.alternatives';
import { ITERABLE_INPUTS } from './predicate.fixtures';

// Evidence for the claims in is-iterable.md. Run with `pnpm bench`. Not a CI
// gate — microbenchmarks are too noisy — just reproducible evidence,
// snapshotted into the notes with an environment stamp. Correctness is enforced
// separately by is-iterable.alternatives.test.ts.

type Guard = (value: unknown) => boolean;

// The corpus split by kind, to show where each form spends its time: the forms
// differ on primitives, where V8 reads a member off a wrapper faster than off
// the primitive itself.
const OBJECT_INPUTS = ITERABLE_INPUTS.filter(
  (input) =>
    typeof input === 'function' ||
    (typeof input === 'object' && input !== null),
);
const PRIMITIVE_INPUTS = ITERABLE_INPUTS.filter(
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
  ['the corpus', ITERABLE_INPUTS],
  ['objects', OBJECT_INPUTS],
  ['primitives', PRIMITIVE_INPUTS],
] as const) {
  test(`isIterable, over ${label}`, async ({ bench }) => {
    await bench.compare(
      bench('isIterable (chosen)', run(inputs, isIterable)),
      bench('direct read', run(inputs, isIterableDirectRead)),
      bench(
        'Symbol.iterator in Object(value)',
        run(inputs, isIterableObjectCoerce),
      ),
    );
  });
}
