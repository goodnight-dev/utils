import { describe, expect, expectTypeOf, it } from 'vitest';

import * as api from './index';

// Guards the package's public surface. The package exports types alone, so at
// run time its barrel holds nothing, and a type it forgot to re-export fails
// to compile here.
describe('package entry point', () => {
  it('exports no value at run time', () => {
    expect(Object.keys(api)).toStrictEqual([]);
  });

  it('exports ReadonlyDeep', () => {
    expectTypeOf<api.ReadonlyDeep<{ list: string[] }>>().toEqualTypeOf<{
      readonly list: readonly string[];
    }>();
  });
});
