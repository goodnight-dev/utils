import { describe, expect, it } from 'vitest';

import * as api from './index';

// Guards the package's public surface. A function that is implemented and tested
// but never re-exported from the barrel would still pass its own test — and ship
// unreachable. Asserting the barrel here makes a forgotten re-export fail.
describe('package entry point', () => {
  it('exports exactly the documented public surface', () => {
    expect(
      Object.keys(api).toSorted((a, b) => a.localeCompare(b)),
    ).toStrictEqual([
      'HttpStatus',
      'isClientError',
      'isInformational',
      'isRedirection',
      'isServerError',
      'isSuccessful',
    ]);
  });

  it('exports each class predicate as a function', () => {
    const predicates = Object.entries(api).filter(
      ([name]) => name !== 'HttpStatus',
    );

    for (const [name, member] of predicates) {
      expect(typeof member, name).toBe('function');
    }
  });

  it('exports HttpStatus as a frozen object', () => {
    expect(Object.isFrozen(api.HttpStatus)).toBe(true);
  });
});
