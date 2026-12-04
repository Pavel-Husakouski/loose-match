import { describe, it } from 'mocha';
import { aNumber as mainANumber, aString as mainAString, instanceOf } from '../src/functions';
import { AssertionError, functions, match, validate } from '../src';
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

    it('still resolves a bare FunctionRule through validate and match().with()', () => {
      expect(validate(mainANumber(), 42)).to.match([true]);
      match(42).with(mainANumber());
    });

    it('still validates all-expression and all-function raw trees', () => {
      expect(validate({ a: aString(), b: aNumber() }, { a: 'x', b: 1 })).to.match([true]);
      expect(validate({ a: mainAString(), b: mainANumber() }, { a: 'x', b: 1 })).to.match([true]);
    });

    it('rejects a raw tree mixing an expression and a function rule instead of silently misvalidating', () => {
      // Out of contract (the type excludes FunctionRule from an expression tree);
      // reachable via `as any`/plain JS, so fail loudly rather than validating .type/.args.
      expect(() => validate({ a: aString(), b: mainANumber() } as any, { a: 'x', b: 1 })).to.throw(
        instanceOf(Error, { message: 'bare functions are not supported by expressions' })
      );
    });
  });

  describe('raw object schemas (bare {} === objectShape)', () => {
    it('compiles a nested expression matcher inside a bare object', () => {
      // valid value must not throw (regression: the nested expression used to be
      // mis-compiled as a plain object)
      match({ id: 'hello' }).with({ id: aString() });

      const err = captured(() => match({ id: 42 }).with({ id: aString() }));
      expect(err).to.match(instanceOf(AssertionError));
      expect(err.message).to.match('id\n- expected: <string>\n+ actual: 42');
    });

    it('produces the same issues as the equivalent Fn.* schema', () => {
      const viaExpression = validate({ id: aString() }, { id: 42 });
      const viaFunction = validate({ id: mainAString() }, { id: 42 });

      expect(viaExpression).to.match([
        false,
        [{ path: ['id'], code: 'type', message: 'expected a string, got [object Number]' }],
      ]);
      expect(viaExpression).to.match(viaFunction);
    });
  });

  describe('functions namespace', () => {
    it('exposes the function backend builders', () => {
      const rule = functions.objectShape({ id: functions.aString() });

      expect(rule({ id: 'x' })).to.match([true]);
      expect(rule({ id: 42 } as any)).to.match([
        false,
        [{ path: ['id'], code: 'type', message: 'expected a string, got [object Number]' }],
      ]);
    });
  });
});
