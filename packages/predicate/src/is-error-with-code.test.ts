import {
  afterEach,
  assert,
  beforeEach,
  describe,
  expect,
  expectTypeOf,
  it,
} from 'vitest';

import { isErrorWithCode } from './is-error-with-code';
import { ANY_NUMBER } from './predicate.fixtures';

// An error from another realm (a `vm` context, an iframe) is a real error whose
// prototype chain reaches that realm's `Error.prototype`, not this one's. A test
// cannot make a realm without a platform's API, so this error stands in for one:
// its prototype chain skips `Error.prototype`, which `instanceof Error` misses
// as it misses another realm's.
function fromAnotherRealm(): unknown {
  return Object.setPrototypeOf(
    Object.assign(new Error('made in another realm'), { code: 'ENOENT' }),
    Object.prototype,
  );
}

// An error whose class sets a `Symbol.toStringTag` of its own, which
// `Object.prototype.toString` reports in place of `Error`.
function withTagOfItsOwn(): unknown {
  return Object.defineProperty(
    Object.assign(new Error('tagged'), { code: 'ENOENT' }),
    Symbol.toStringTag,
    { value: 'TaggedError' },
  );
}

// The samples are typed `unknown`, so no sample's type decides the guard, and
// labeled by index, since an error's string form does not tell them apart.
describe('isErrorWithCode', () => {
  it('returns `true` for an error that carries a string code, whatever its class', () => {
    const errors: readonly unknown[] = [
      Object.assign(new Error('no such file or directory'), { code: 'ENOENT' }),
      Object.assign(new TypeError('wrong type'), {
        code: 'ERR_INVALID_ARG_TYPE',
      }),
      Object.assign(new RangeError('out of range'), {
        code: 'ERR_OUT_OF_RANGE',
      }),
      Object.assign(new AggregateError([], 'all failed'), {
        code: 'ERR_ALL_FAILED',
      }),
      Object.assign(new Error('an empty code'), { code: '' }),
    ];
    for (const [index, error] of errors.entries()) {
      expect(isErrorWithCode(error), `error #${String(index)}`).toBe(true);
    }
  });

  it('with a code, returns `true` only for an error that carries that code', () => {
    const missing: unknown = Object.assign(new Error('gone'), {
      code: 'ENOENT',
    });
    expect(isErrorWithCode(missing, 'ENOENT')).toBe(true);
    expect(isErrorWithCode(missing, 'EISDIR')).toBe(false);
    expect(isErrorWithCode(missing, 'enoent')).toBe(false);
    expect(isErrorWithCode(missing, '')).toBe(false);
  });

  it('returns `false` for an error without a string code', () => {
    const errors: readonly unknown[] = [
      new Error('no code'),
      new SyntaxError('Unexpected end of JSON input'),
      Object.assign(new Error('a numeric code'), { code: ANY_NUMBER }),
      Object.assign(new Error('an undefined code'), { code: undefined }),
    ];
    for (const [index, error] of errors.entries()) {
      const label = `error #${String(index)}`;
      expect(isErrorWithCode(error), label).toBe(false);
      expect(isErrorWithCode(error, 'ENOENT'), label).toBe(false);
    }
  });

  it('returns `false` for a value that is not an error, though it carries the code', () => {
    const values: readonly unknown[] = [
      { code: 'ENOENT' },
      { code: 'ENOENT', message: 'shaped like one', name: 'Error' },
      { code: 'ENOENT', [Symbol.toStringTag]: 'Error' },
      Object.assign(Object.create(Error.prototype), { code: 'ENOENT' }),
      new Proxy(Object.assign(new Error('proxied'), { code: 'ENOENT' }), {}),
      'ENOENT',
      ANY_NUMBER,
      Symbol('ENOENT'),
      // eslint-disable-next-line unicorn/no-null -- null is the input under test
      null,
      undefined,
    ];
    for (const [index, value] of values.entries()) {
      const label = `value #${String(index)}`;
      expect(isErrorWithCode(value), label).toBe(false);
      expect(isErrorWithCode(value, 'ENOENT'), label).toBe(false);
    }
  });

  it('accepts an error from another realm, which `instanceof Error` misses', () => {
    const foreign = fromAnotherRealm();
    expect(foreign).not.toBeInstanceOf(Error);
    expect(isErrorWithCode(foreign, 'ENOENT')).toBe(true);
  });

  it('accepts an error with a tag of its own', () => {
    expect(isErrorWithCode(withTagOfItsOwn(), 'ENOENT')).toBe(true);
  });

  it('reads a code the error inherits, as from a getter its class defines', () => {
    const prototype = {
      get code(): string {
        return 'ENOENT';
      },
    };
    Reflect.setPrototypeOf(prototype, Error.prototype);
    const inherited = new Error('inherits its code');
    Reflect.setPrototypeOf(inherited, prototype);
    expect(Object.hasOwn(inherited, 'code')).toBe(false);
    expect(isErrorWithCode(inherited, 'ENOENT')).toBe(true);
  });

  it('narrows the value to an error with a string code', () => {
    const value: unknown = Object.assign(new Error('gone'), { code: 'ENOENT' });
    assert(isErrorWithCode(value, 'ENOENT'));
    expectTypeOf(value).toEqualTypeOf<Error & { readonly code: string }>();
    expect(value.code).toBe('ENOENT');
  });
});

// Node has `Error.isError`, so these tests take it away, as a runtime without
// it would be, and put it back after each.
describe('isErrorWithCode where the runtime has no Error.isError', () => {
  const descriptorOfIsError = Object.getOwnPropertyDescriptor(Error, 'isError');

  beforeEach(() => {
    Reflect.deleteProperty(Error, 'isError');
  });

  afterEach(() => {
    if (descriptorOfIsError !== undefined) {
      Object.defineProperty(Error, 'isError', descriptorOfIsError);
    }
  });

  it('tells an error by its `toString` tag, from any realm', () => {
    const missing: unknown = Object.assign(new Error('gone'), {
      code: 'ENOENT',
    });
    const coded: unknown = { code: 'ENOENT' };
    expect('isError' in Error).toBe(false);
    expect(isErrorWithCode(missing)).toBe(true);
    expect(isErrorWithCode(fromAnotherRealm(), 'ENOENT')).toBe(true);
    expect(isErrorWithCode(coded)).toBe(false);
  });

  it('passes an object that spoofs the tag, and misses an error with a tag of its own', () => {
    const spoof: unknown = { code: 'ENOENT', [Symbol.toStringTag]: 'Error' };
    expect(isErrorWithCode(spoof, 'ENOENT')).toBe(true);
    expect(isErrorWithCode(withTagOfItsOwn(), 'ENOENT')).toBe(false);
  });
});
