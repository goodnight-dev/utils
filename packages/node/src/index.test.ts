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
      'findUpSync',
      'fingerprintDirSync',
      'preferCommandSync',
      'runProcess',
      'whichSync',
    ]);
  });

  it('exports each member as a function', () => {
    for (const [name, member] of Object.entries(api)) {
      expect(typeof member, name).toBe('function');
    }
  });
});
