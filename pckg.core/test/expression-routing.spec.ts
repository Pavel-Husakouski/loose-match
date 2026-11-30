import { describe, it } from 'mocha';
import {
  aNumber as mainANumber,
  aString as mainAString,
  AssertionError,
  instanceOf,
  match,
  validate,
} from '../src';
import { aNumber, aString, objectShape } from '../src/expressions';
import { expect } from './@expect';

function captured(fn: () => void): any {
  try {
    fn();
  } catch (e) {
    return e;
  }
  throw new Error('expected match to throw');
}

describe('expression routing', () => {
  describe('validate', () => {
    it('accepts an expression on success', () => {
      expect(validate(aString(), 'x')).to.match([true]);
    });

    it('reports issues from an expression on failure', () => {
      expect(validate(objectShape({ id: aString() }), { id: 42 })).to.match([
        false,
        [{ path: ['id'], code: 'type', message: 'expected a string, got [object Number]' }],
      ]);
    });
  });

  describe('match', () => {
    it('does not throw for a matching expression', () => {
      match('x').with(aString());
    });

    it('throws an AssertionError with the diff message for a failing expression', () => {
      const err = captured(() => match({ id: 42 }).with(objectShape({ id: aString() })));

      expect(err).to.match(instanceOf(AssertionError));
      expect(err.message).to.match('id\n- expected: <string>\n+ actual: 42');
    });
  });

  describe('function backend', () => {
    it('still validates Fn.* schemas', () => {
      expect(validate(mainANumber(), 42)).to.match([true]);
    });

    it('still returns flat-issue failures for Fn.* schemas', () => {
      expect(validate(mainAString(), 42)).to.match([
        false,
        [{ path: [], code: 'type', message: 'expected a string, got [object Number]' }],
      ]);
    });
  });
});
