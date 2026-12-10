import { describe, expect, it } from 'vitest';

import { takeOutput } from './vitest.setup';

// vitest.setup.ts records what a test writes, and fails the test when the
// record is not empty. Each test here takes the record itself, so it passes
// only when the write was recorded, and an upgrade that stops the recording
// fails here instead of letting output pass unseen.
describe('the output guard', () => {
  it.each(['debug', 'dir', 'dirxml', 'error', 'info', 'log', 'warn'] as const)(
    'records console.%s',
    (method) => {
      console[method]('probe');
      expect(takeOutput()).toStrictEqual([`console.${method}: probe`]);
    },
  );

  it.each([
    [
      'assert',
      (): void => {
        console.assert(false, 'probe');
      },
    ],
    [
      'count',
      (): void => {
        console.count('probe');
      },
    ],
    [
      'group',
      (): void => {
        console.group('probe');
        console.groupEnd();
      },
    ],
    [
      'table',
      (): void => {
        console.table(['probe']);
      },
    ],
    [
      'timeEnd',
      (): void => {
        console.time('probe');
        console.timeEnd('probe');
      },
    ],
    [
      'trace',
      (): void => {
        console.trace('probe');
      },
    ],
  ])('records console.%s, which writes through another method', (_, write) => {
    write();
    expect(takeOutput()).toHaveLength(1);
  });
});
