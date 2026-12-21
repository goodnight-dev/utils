import { describe, expect, expectTypeOf, it } from 'vitest';

import { HttpStatus } from './http-status';
import { isClientError } from './is-client-error';
import { isInformational } from './is-informational';
import { isRedirection } from './is-redirection';
import { isServerError } from './is-server-error';
import { isSuccessful } from './is-successful';

// The reason phrase of each code `HttpStatus` names, as RFC 9110 and RFC 6585
// define it and the IANA registry lists it
// (https://www.iana.org/assignments/http-status-codes): a second transcription
// of the standards, made apart from the table, so a mistyped name or code in
// either one fails.
const REASON_PHRASES = {
  100: 'Continue',
  101: 'Switching Protocols',
  200: 'OK',
  201: 'Created',
  202: 'Accepted',
  203: 'Non-Authoritative Information',
  204: 'No Content',
  205: 'Reset Content',
  206: 'Partial Content',
  300: 'Multiple Choices',
  301: 'Moved Permanently',
  302: 'Found',
  303: 'See Other',
  304: 'Not Modified',
  307: 'Temporary Redirect',
  308: 'Permanent Redirect',
  400: 'Bad Request',
  401: 'Unauthorized',
  402: 'Payment Required',
  403: 'Forbidden',
  404: 'Not Found',
  405: 'Method Not Allowed',
  406: 'Not Acceptable',
  407: 'Proxy Authentication Required',
  408: 'Request Timeout',
  409: 'Conflict',
  410: 'Gone',
  411: 'Length Required',
  412: 'Precondition Failed',
  413: 'Content Too Large',
  414: 'URI Too Long',
  415: 'Unsupported Media Type',
  416: 'Range Not Satisfiable',
  417: 'Expectation Failed',
  421: 'Misdirected Request',
  422: 'Unprocessable Content',
  426: 'Upgrade Required',
  428: 'Precondition Required',
  429: 'Too Many Requests',
  431: 'Request Header Fields Too Large',
  500: 'Internal Server Error',
  501: 'Not Implemented',
  502: 'Bad Gateway',
  503: 'Service Unavailable',
  504: 'Gateway Timeout',
  505: 'HTTP Version Not Supported',
  511: 'Network Authentication Required',
};

const CLASS_PREDICATES = {
  isClientError,
  isInformational,
  isRedirection,
  isServerError,
  isSuccessful,
};

function toConstantCase(phrase: string): string {
  return phrase.toUpperCase().replaceAll(/[ \-]/gv, '_');
}

describe('HttpStatus', () => {
  it('names each code by its reason phrase, in constant case', () => {
    const expected = Object.fromEntries(
      Object.entries(REASON_PHRASES).map(([code, phrase]) => [
        toConstantCase(phrase),
        Number(code),
      ]),
    );

    expect(HttpStatus).toStrictEqual(expected);
  });

  it('names each code once', () => {
    const codes = Object.values(HttpStatus);

    expect(new Set(codes).size).toBe(codes.length);
  });

  it('puts each code in exactly one class', () => {
    for (const [name, code] of Object.entries(HttpStatus)) {
      const classes = Object.entries(CLASS_PREDICATES)
        .filter(([, isInClass]) => isInClass(code))
        .map(([predicate]) => predicate);

      expect(classes, name).toHaveLength(1);
    }
  });

  it('is frozen, so no module can change a code for the others', () => {
    const before = { ...HttpStatus };

    expect(Object.isFrozen(HttpStatus)).toBe(true);
    expect(Reflect.set(HttpStatus, 'OK', HttpStatus.CREATED)).toBe(false);
    expect(Reflect.deleteProperty(HttpStatus, 'OK')).toBe(false);
    expect(
      Reflect.defineProperty(HttpStatus, 'USE_PROXY', { value: NaN }),
    ).toBe(false);
    expect(HttpStatus).toStrictEqual(before);
  });

  it('types each member as its code, read-only', () => {
    expectTypeOf(HttpStatus).toEqualTypeOf<Readonly<typeof HttpStatus>>();
    expectTypeOf(HttpStatus.NOT_FOUND).toExtend<HttpStatus>();
  });

  it('names the union of its codes as a type of the same name', () => {
    expectTypeOf<HttpStatus>().toEqualTypeOf<
      (typeof HttpStatus)[keyof typeof HttpStatus]
    >();
    expectTypeOf<HttpStatus>().toExtend<number>();
    expectTypeOf<number>().not.toExtend<HttpStatus>();
  });
});
