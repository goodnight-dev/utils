import { describe, expect, expectTypeOf, it, vi } from 'vitest';

import { HttpStatus } from './http-status';
import {
  CLIENT_ERROR_CODES,
  INFORMATIONAL_CODES,
  NOT_INTEGERS,
  REDIRECTION_CODES,
  SERVER_ERROR_CODES,
  SUCCESSFUL_CODES,
  UNCLASSED_INTEGERS,
} from './http.fixtures';
import { isSuccessful } from './is-successful';

describe('isSuccessful', () => {
  it('returns `true` for every 2xx code, registered or not', () => {
    for (const status of SUCCESSFUL_CODES) {
      expect(isSuccessful(status), String(status)).toBe(true);
    }
  });

  it('returns `false` for the codes of every other class', () => {
    for (const status of [
      ...INFORMATIONAL_CODES,
      ...REDIRECTION_CODES,
      ...CLIENT_ERROR_CODES,
      ...SERVER_ERROR_CODES,
    ]) {
      expect(isSuccessful(status), String(status)).toBe(false);
    }
  });

  it('returns `false` for an integer outside the valid range', () => {
    for (const status of UNCLASSED_INTEGERS) {
      expect(isSuccessful(status), String(status)).toBe(false);
    }
  });

  it('returns `false` for a number that is not an integer', () => {
    for (const value of NOT_INTEGERS) {
      expect(isSuccessful(value), String(value)).toBe(false);
    }
  });

  it('returns `false` for a non-number from untyped code, without converting it', () => {
    const valueOf = vi.fn<() => number>(() => HttpStatus.OK);

    // @ts-expect-error: the value is outside the parameter's type on purpose
    expect(isSuccessful(String(HttpStatus.OK))).toBe(false);
    // @ts-expect-error: the value is outside the parameter's type on purpose
    expect(isSuccessful({ valueOf })).toBe(false);
    expect(valueOf).not.toHaveBeenCalled();
  });

  it('takes a number and returns a boolean', () => {
    expectTypeOf(isSuccessful).toEqualTypeOf<(status: number) => boolean>();
  });
});
