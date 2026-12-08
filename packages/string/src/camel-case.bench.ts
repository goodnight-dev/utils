import { test } from 'vitest';

import { camelCase } from './camel-case';
import {
  camelCaseAlphanumericHelper,
  camelCaseAsciiBitwise,
  camelCaseAsciiFirstHelper,
  camelCaseForOf,
  camelCasePush,
} from './camel-case.alternatives';
import { STRING_INPUTS } from './string.fixtures';

// Evidence for the claims in camel-case.md. Run with `pnpm bench`. These
// numbers are not a CI gate — microbenchmarks are too noisy to fail a build on
// — they are reproducible evidence, snapshotted into the notes with an
// environment stamp. Correctness is enforced separately by
// camel-case.alternatives.test.ts.

function run(fn: (value: string) => string): void {
  for (const input of STRING_INPUTS) {
    fn(input);
  }
}

test('camelCase — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('camelCase (chosen: indexed, pre-sized array)', () => {
      run(camelCase);
    }),
    bench('for...of (code-point iteration, push)', () => {
      run(camelCaseForOf);
    }),
    bench('indexed, push (no pre-sized array)', () => {
      run(camelCasePush);
    }),
  );
});

test('camelCase — reference only (fails parity, never shipped)', async ({
  bench,
}) => {
  await bench('ASCII bitwise (not Unicode-correct)', () => {
    run(camelCaseAsciiBitwise);
  }).run();
});

// The loop split so that no function passes ESLint's complexity cap of 10,
// against the one-function loop that ships with a `complexity` override. See
// "Split under the complexity cap" in camel-case.md.
test('camelCase — split under the complexity cap', async ({ bench }) => {
  await bench.compare(
    bench('camelCase (chosen: the loop in one function)', () => {
      run(camelCase);
    }),
    bench('ASCII alphanumeric test in a helper', () => {
      run(camelCaseAlphanumericHelper);
    }),
    bench('ASCII range first, then the helper', () => {
      run(camelCaseAsciiFirstHelper);
    }),
  );
});
