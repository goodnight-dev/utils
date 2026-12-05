import { describe, expect, it } from 'vitest';

import * as api from './index';

describe('package entry point', () => {
  it('exports exactly the documented public surface', () => {
    expect(Object.keys(api).sort()).toStrictEqual([
      'isAsciiString',
      'isDefined',
      'isIterable',
      'isRecord',
    ]);
  });

  it('exports each member as a function', () => {
    for (const [name, member] of Object.entries(api)) {
      expect(typeof member, name).toBe('function');
    }
  });
});
