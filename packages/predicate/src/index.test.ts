import { describe, expect, it } from 'vitest';

import * as api from './index';

describe('package entry point', () => {
  it('exports exactly the documented public surface', () => {
    expect(
      Object.keys(api).toSorted((a, b) => a.localeCompare(b)),
    ).toStrictEqual([
      'isArrayOf',
      'isAsciiString',
      'isAsyncIterable',
      'isDefined',
      'isErrorWithCode',
      'isIterable',
      'isKeyOf',
      'isOneOf',
      'isRecord',
      'isRecordOf',
    ]);
  });

  it('exports each member as a function', () => {
    for (const [name, member] of Object.entries(api)) {
      expect(member, name).toBeTypeOf('function');
    }
  });
});
