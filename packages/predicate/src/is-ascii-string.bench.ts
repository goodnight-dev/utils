import { test } from 'vitest';

import { isAsciiString } from './is-ascii-string';
import {
  isAsciiStringEvery,
  isAsciiStringForLoop,
  isAsciiStringWhileCachedLength,
} from './is-ascii-string.alternatives';
import { ASCII_INPUTS } from './predicate.fixtures';

function run(isAccepted: (value: unknown) => boolean): void {
  for (const input of ASCII_INPUTS) {
    isAccepted(input);
  }
}

test('isAsciiString', async ({ bench }) => {
  await bench.compare(
    bench('isAsciiString (chosen: ReDoS-safe regex)', () => {
      run(isAsciiString);
    }),
    bench('for loop (charCodeAt)', () => {
      run(isAsciiStringForLoop);
    }),
    bench('while loop (cached length)', () => {
      run(isAsciiStringWhileCachedLength);
    }),
    bench('spread + every', () => {
      run(isAsciiStringEvery);
    }),
  );
});
