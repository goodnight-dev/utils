import { test } from 'vitest';

import {
  capitalizeCharAt,
  capitalizeCodePointAt,
  capitalizeSegmenter,
  capitalizeSurrogateMask,
} from './capitalize.alternatives';
import { capitalize } from './capitalize';
import { STRING_INPUTS } from './string.fixtures';

// Evidence for the claims in capitalize.md. Run with `pnpm bench`. These
// numbers are not a CI gate — microbenchmarks are too noisy to fail a build on
// — they are reproducible evidence, snapshotted into the notes with an
// environment stamp. Correctness is enforced separately by
// capitalize.alternatives.test.ts.

// Read the corpus once into a local. Each `capitalize` call is short enough that
// re-reading the import in the hot loop (Vitest's module runner turns it into a
// getter access) would add measurable overhead and trip Vitest's benchmark
// warning.
const inputs = STRING_INPUTS;

function run(fn: (value: string) => string): void {
  for (const input of inputs) {
    fn(input);
  }
}

test('capitalize — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('capitalize (chosen: destructure the first code point)', () => {
      run(capitalize);
    }),
    bench('surrogate-pair bit masks (charCodeAt x2)', () => {
      run(capitalizeSurrogateMask);
    }),
    bench('codePointAt(0) range check', () => {
      run(capitalizeCodePointAt);
    }),
    bench('Intl.Segmenter first grapheme (shared instance)', () => {
      run(capitalizeSegmenter);
    }),
  );
});

test('capitalize — reference only (fails parity, never shipped)', async ({
  bench,
}) => {
  await bench('charAt(0) (previous impl, skips astral letters)', () => {
    run(capitalizeCharAt);
  }).run();
});
