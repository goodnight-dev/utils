import { test } from 'vitest';

import { snakeCase } from './snake-case';
import {
  snakeCaseAsciiOnly,
  snakeCaseCodePointLookahead,
  snakeCaseCodePointLoop,
  snakeCaseRegex,
  snakeCaseWordStartParameters,
} from './snake-case.alternatives';
import { STRING_INPUTS } from './string.fixtures';

// Evidence for the claims in snake-case.md. Run with `pnpm bench`. These
// numbers are not a CI gate — microbenchmarks are too noisy to fail a build on
// — they are reproducible evidence, snapshotted into the notes with an
// environment stamp. Correctness is enforced separately by
// snake-case.alternatives.test.ts.

function run(candidate: (value: string) => string): void {
  for (const input of STRING_INPUTS) {
    candidate(input);
  }
}

test('snakeCase — correct candidates', async ({ bench }) => {
  await bench.compare(
    bench('snakeCase (chosen: inline classification, push)', () => {
      run(snakeCase);
    }),
    bench('two-pass regex (split and join)', () => {
      run(snakeCaseRegex);
    }),
  );
});

test('snakeCase — reference only (fails parity, never shipped)', async ({
  bench,
}) => {
  await bench('ASCII only (not Unicode-correct)', () => {
    run(snakeCaseAsciiOnly);
  }).run();
});

// The shared engine in the forms eslint-plugin-unicorn asks for, against the
// shipped engine, which keeps `charCodeAt` in its loop and its lookahead with
// overrides. See "The forms eslint-plugin-unicorn prefers" in snake-case.md.
test('snakeCase — the forms eslint-plugin-unicorn prefers', async ({
  bench,
}) => {
  await bench.compare(
    bench('snakeCase (chosen: charCodeAt)', () => {
      run(snakeCase);
    }),
    bench('codePointAt in the loop', () => {
      run(snakeCaseCodePointLoop);
    }),
    bench('codePointAt in the lookahead', () => {
      run(snakeCaseCodePointLookahead);
    }),
  );
});

// The shipped engine, whose word-start test takes one options object, as
// `max-params` asks, against the same engine passing the test's five values as
// parameters of their own. See "Three parameters at most" in snake-case.md.
test('snakeCase — three parameters at most', async ({ bench }) => {
  await bench.compare(
    bench('snakeCase (chosen: one options object)', () => {
      run(snakeCase);
    }),
    bench('five parameters', () => {
      run(snakeCaseWordStartParameters);
    }),
  );
});
