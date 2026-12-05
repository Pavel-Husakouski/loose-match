import { describe, it } from 'mocha';
import { aNumber, aString as mainAString, instanceOf } from '../src/functions';
import { AssertionError, match, validate } from '../src';
import { aString, instanceOf as exprInstanceOf, objectShape, re } from '../src/expressions';
import { expect } from './@expect';

function captured(fn: () => void): any {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('expected match to throw');
}

describe('match issues', () => {
  it('throws an AssertionError with the diff message, issues, actual and expected tree', () => {
    const err = captured(() => match({ id: 42 }).with(objectShape({ id: aString() })));

    expect(err).to.match(instanceOf(AssertionError));
    expect(err.message).to.match('id\n- expected: <string>\n+ actual: 42');
    expect(err.issues).to.match([
      { path: ['id'], code: 'type', message: 'expected a string, got [object Number]' },
    ]);
    expect(err.actual).to.match({ id: 42 });
    expect(err.expected).to.match({ id: '<string>' });
  });

  it('reports concrete expected and actual for instanceOf with an extra rule', () => {
    const err = captured(() => match(new Error('nope')).with(exprInstanceOf(Error, { message: re(/x/) })));

    expect(err).to.match(instanceOf(AssertionError));
    expect(err.message).to.match('message\n- expected: /x/\n+ actual: nope');
    expect(err.expected).to.match({ message: '/x/' });
  });

  it('falls back to formatted issues when the schema is not expression-compatible', () => {
    const err = captured(() => match('x').with(aNumber()));

    expect(err).to.match(instanceOf(AssertionError));
    expect(err.message).to.match('expected a number, got [object String]');
    expect(err.issues).to.match([
      { path: [], code: 'type', message: 'expected a number, got [object String]' },
    ]);

    if (err.expected !== undefined) {
      throw new AssertionError('expected err.expected to be undefined', err.expected, undefined);
    }
  });

  it('does not throw on a successful match', () => {
    match(42).with(aNumber());
  });

  it('throws a clear Error when a bare-function rule returns a non-ValidationResult', () => {
    const err = captured(() => match('x').with((() => undefined) as any));

    expect(err).to.match(instanceOf(Error));
    expect(err.message).to.match('rule returned an invalid result; expected [true] or [false, Issue[]]');
    if (err instanceof AssertionError || !(err instanceof Error)) {
      throw new AssertionError('expected a plain Error from the malformed rule', err, undefined);
    }
  });

  describe('with a failure callback', () => {
    it('suppresses the throw when the callback returns a falsy value', () => {
      match(42).with(aString(), () => false);
      match(42).with(aString(), () => '');
      match(42).with(aString(), () => 0);
      match(42).with(aString(), () => null);
      match(42).with(aString(), () => undefined);
      match(42).with(aString(), () => NaN);
    });

    it('throws the default AssertionError when the callback returns a truthy non-Error', () => {
      const err = captured(() => match(42).with(aString(), () => 'custom' as any));

      expect(err).to.match(instanceOf(AssertionError));
      if (typeof err === 'string') {
        throw new AssertionError('callback return was thrown raw', err, undefined);
      }
    });

    it('throws the returned Error as-is', () => {
      const err = captured(() => match(42).with(aString(), () => new Error('custom')));

      expect(err).to.match(instanceOf(Error));
      expect(err.message).to.match('custom');
      if (err instanceof AssertionError) {
        throw new AssertionError('returned Error was replaced by AssertionError', err, undefined);
      }
    });

    it('still throws an AssertionError when no callback is supplied', () => {
      const err = captured(() => match(42).with(aString()));

      expect(err).to.match(instanceOf(AssertionError));
    });

    it('throws a callback-supplied AssertionError as-is', () => {
      const err = captured(() =>
        match(42).with(aString(), ({ message, actual, schema }) => new AssertionError(message, actual, schema))
      );

      expect(err).to.match(instanceOf(AssertionError));
      expect(err.actual).to.match(42);
    });
  });
});

describe('validate', () => {
  it('returns a structured success result', () => {
    expect(validate(aNumber(), 42)).to.match([true]);
  });

  it('returns a structured failure result', () => {
    expect(validate(mainAString(), 42)).to.match([
      false,
      [{ path: [], code: 'type', message: 'expected a string, got [object Number]' }],
    ]);
  });

  it('still returns [true] for a valid bare FunctionRule', () => {
    expect(validate(aNumber(), 1)).to.match([true]);
  });

  it('throws a clear Error when a rule returns undefined', () => {
    const err = captured(() => validate((() => undefined) as any, 'x'));

    expect(err).to.match(instanceOf(Error));
    expect(err.message).to.match('rule returned an invalid result; expected [true] or [false, Issue[]]');
    if (err instanceof AssertionError || !(err instanceof Error)) {
      throw new AssertionError('expected a plain Error from the malformed rule', err, undefined);
    }
  });

  it('throws a clear Error when a rule returns true', () => {
    const err = captured(() => validate((() => true) as any, 'x'));

    expect(err).to.match(instanceOf(Error));
    expect(err.message).to.match('rule returned an invalid result; expected [true] or [false, Issue[]]');
    if (err instanceof AssertionError || !(err instanceof Error)) {
      throw new AssertionError('expected a plain Error from the malformed rule', err, undefined);
    }
  });
});
