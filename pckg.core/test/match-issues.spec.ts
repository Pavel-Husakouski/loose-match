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
});
