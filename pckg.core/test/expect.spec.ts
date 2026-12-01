import { aNumber, aString, instanceOf } from '../src/functions';
import { AssertionError, match } from '../src';

describe('expect', () => {
  it('expect', () => {
    match(1).with(aNumber());
  });

  it('self-testing', () => {
    let error: unknown;

    try {
      match([true]).with(
        [false, [{ path: [], code: 'invalid', message: 'failed expectation' }]],
        ({ message, actual, schema }) => new AssertionError(message, actual, schema)
      );
    } catch (e) {
      error = e;
    }

    match(error).with(
      instanceOf(AssertionError, {
        message: '[0]\n- expected: false\n+ actual: true',
        actual: [true],
        expected: [false, [{ path: [], code: 'invalid', message: 'failed expectation' }]],
      })
    );
  });

  it('expect, failed', () => {
    let error: unknown;

    try {
      match(1).with(aString());
    } catch (e) {
      error = e;
    }

    match(error).with(
      instanceOf(AssertionError, {
        message: 'expected a string, got [object Number]',
        actual: 1,
        expected: undefined,
      })
    );
  });

  it('expect, match with instance', () => {
    let error: unknown;

    try {
      match(1).with(aString());
    } catch (e) {
      error = e;
    }

    const assertionError = new AssertionError(
      'expected a string, got [object Number]',
      1,
      undefined,
      [{ path: [], code: 'type', message: 'expected a string, got [object Number]' }]
    );

    match(error).with(assertionError);
  });

  it('expect, match with instance 2', () => {
    let error: unknown;

    try {
      match({ a: 'x' }).with({ a: ['x'] });
    } catch (e) {
      error = e;
    }

    const assertionError = new AssertionError(
      'a\n- expected: ["x"]\n+ actual: x',
      { a: 'x' },
      { a: ['x'] },
      [{ path: ['a'], code: 'type', message: 'expected array, got [object String]' }]
    );

    match(error).with(assertionError);
  });
});
