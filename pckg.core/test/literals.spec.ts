import { describe, it } from 'mocha';
import { runInNewContext } from 'node:vm';
import { aBigInt, aBoolean, aDate, aNumber, aString, instanceOf, literal, re } from '../src/functions';
import { __isLiteral, validate } from '../src';
import { expect } from './@expect';

describe('literal', () => {
  it('string', () => {
    const schema = literal('test');

    expect(validate(schema, 'test')).to.match([true]);
  });

  it('string, failed', () => {
    const schema = literal('test');

    expect(validate(schema, 'not a test')).to.match([
      false,
      [{ path: [], code: 'literal', message: 'expected String test, got String not a test' }],
    ]);
  });

  it('string, failed', () => {
    const schema = literal('test');

    expect(validate(schema, 'not a test')).to.match([
      false,
      [{ path: [], code: 'literal', message: 'expected String test, got String not a test' }],
    ]);
  });

  it('number', () => {
    const schema = literal(1);

    expect(validate(schema, 1)).to.be.true();
  });

  it('infinity', () => {
    const schema = literal(Infinity);

    expect(validate(schema, -Infinity)).to.match([
      false,
      [{ path: [], code: 'literal', message: `expected Number Infinity, got Number -Infinity` }],
    ]);
  });

  it('+0 and -0', () => {
    const schema = literal(0);

    expect(validate(schema, -0)).to.be.true();
  });

  it('number, failed', () => {
    const schema = literal(1);

    expect(validate(schema, 2)).to.match([false, [{ path: [], code: 'literal', message: `expected Number 1, got Number 2` }]]);
  });

  it('boolean', () => {
    const schema = literal(true);

    expect(validate(schema, true)).to.match([true]);
  });

  it('boolean, failed', () => {
    const schema = literal(true);

    expect(validate(schema, false)).to.match([false, [{ path: [], code: 'literal', message: `expected Boolean true, got Boolean false` }]]);
  });

  it('null', () => {
    const schema = literal(null);

    expect(validate(schema, null)).to.match([true]);
  });

  it('null', () => {
    const schema = null;

    expect(validate(schema, null)).to.match([true]);
  });

  it('null, failed', () => {
    const schema = literal(null);

    expect(validate(schema, undefined)).to.match([false, [{ path: [], code: 'literal', message: `expected null, got undefined` }]]);
  });

  it('null, failed', () => {
    const schema = null;

    expect(validate(schema, undefined)).to.match([false, [{ path: [], code: 'literal', message: `expected null, got undefined` }]]);
  });

  it('undefined', () => {
    const schema = literal(undefined);

    expect(validate(schema, undefined)).to.match([true]);
  });

  it('undefined', () => {
    const schema = undefined;

    expect(validate(schema, undefined)).to.match([true]);
  });

  it('undefined, failed', () => {
    const schema = literal(undefined);

    expect(validate(schema, null)).to.match([false, [{ path: [], code: 'literal', message: `expected undefined, got null` }]]);
  });

  it('undefined, failed', () => {
    const schema = undefined;

    expect(validate(schema, null)).to.match([false, [{ path: [], code: 'literal', message: `expected undefined, got null` }]]);
  });

  it('date', () => {
    const schema = literal(new Date(0));

    expect(validate(schema, new Date(0))).to.match([true]);
  });

  it('date, failed', () => {
    const schema = literal(new Date(0));

    expect(validate(schema, new Date(1))).to.match([
      false,
      [{ path: [], code: 'literal', message: `expected Date 1970-01-01T00:00:00.000Z, got Date 1970-01-01T00:00:00.001Z` }],
    ]);
  });

  it('invalid date, failed', () => {
    const schema = literal(new Date(NaN));

    expect(validate(schema, 'x')).to.match([
      false,
      [{ path: [], code: 'literal', message: 'expected Date Invalid Date, got String x' }],
    ]);
  });

  it('date, cross-realm', () => {
    const localDate = new Date(0);
    const foreignDate = runInNewContext('new Date(0)') as Date;

    expect(validate(literal(localDate), foreignDate)).to.match([true]);
    expect(validate(literal(foreignDate), localDate)).to.match([true]);
  });

  it('a number', () => {
    const schema = aNumber();

    expect(validate(schema, 1)).to.match([true]);
  });

  it('a number, failed', () => {
    const schema = aNumber();

    expect(validate(schema, '1')).to.match([false, [{ path: [], code: 'type', message: `expected a number, got [object String]` }]]);
  });

  it('string', () => {
    const schema = aString();

    expect(validate(schema, 'test')).to.match([true]);
  });

  it('string with length', () => {
    const schema = aString({ length: 4 });

    expect(validate(schema, 'test')).to.match([true]);
    expect(validate(schema, '')).to.match([false, [{ path: [], code: 'arity', message: `expected string of length 4, got length 0` }]]);
    expect(validate(schema, null)).to.match([false, [{ path: [], code: 'type', message: `expected a string, got [object Null]` }]]);
  });

  it('string, failed', () => {
    const schema = aString();

    expect(validate(schema, 1)).to.match([false, [{ path: [], code: 'type', message: `expected a string, got [object Number]` }]]);
  });

  it('date', () => {
    const schema = aDate();

    expect(validate(schema, new Date())).to.match([true]);
  });

  it('date, cross-realm', () => {
    const foreignDate = runInNewContext('new Date()') as Date;

    expect(validate(aDate(), foreignDate)).to.match([true]);
    expect(__isLiteral(foreignDate)).to.match(true);
  });

  it('date, failed', () => {
    const schema = aDate();

    expect(validate(schema, 1)).to.match([false, [{ path: [], code: 'type', message: `expected a date, got [object Number]` }]]);
  });

  it('date, invalid Date is supported (value and schema)', () => {
    const invalid = new Date(NaN);

    // value: aDate() accepts any Date, including an invalid one
    expect(validate(aDate(), invalid)).to.match([true]);

    // schema: literal(invalidDate) matches another invalid Date, not a valid one
    expect(validate(literal(invalid), new Date(NaN))).to.match([true]);
    expect(validate(literal(invalid), new Date(0))).to.match([false, [{ path: [], code: 'literal' }]]);

    // a valid-date literal does not match an invalid Date value
    expect(validate(literal(new Date(0)), invalid)).to.match([false, [{ path: [], code: 'literal' }]]);
  });

  it('boolean', () => {
    const schema = aBoolean();

    expect(validate(schema, true)).to.match([true]);
  });

  it('boolean, failed', () => {
    const schema = aBoolean();

    expect(validate(schema, 1)).to.match([false, [{ path: [], code: 'type', message: `expected a boolean, got [object Number]` }]]);
  });

  it('bigint', () => {
    const schema = aBigInt();

    expect(validate(schema, 1n)).to.match([true]);
    expect(validate(schema, 1)).to.match([false, [{ path: [], code: 'type', message: `expected a bigint, got [object Number]` }]]);
  });

  it('bigint, failed', () => {
    const schema = aBigInt();

    expect(validate(schema, 1)).to.match([false, [{ path: [], code: 'type', message: `expected a bigint, got [object Number]` }]]);
  });

  it('aString rejects a boxed string', () => {
    expect(validate(aString(), new String('x'))).to.match([
      false,
      [{ path: [], code: 'type', message: `expected a string, got [object String]` }],
    ]);
  });

  it('aNumber rejects a boxed number', () => {
    expect(validate(aNumber(), new Number(1))).to.match([
      false,
      [{ path: [], code: 'type', message: `expected a number, got [object Number]` }],
    ]);
  });

  it('aBoolean rejects a boxed boolean', () => {
    expect(validate(aBoolean(), new Boolean(true))).to.match([
      false,
      [{ path: [], code: 'type', message: `expected a boolean, got [object Boolean]` }],
    ]);
  });

  it('aBigInt rejects a boxed bigint', () => {
    expect(validate(aBigInt(), Object(1n))).to.match([
      false,
      [{ path: [], code: 'type', message: `expected a bigint, got [object BigInt]` }],
    ]);
  });

  it('literal distinguishes a boxed string from its primitive', () => {
    expect(validate(literal('x'), new String('x'))).to.match([
      false,
      [{ path: [], code: 'literal', message: `expected String x, got String [boxed] x` }],
    ]);
  });

  it('throws a clear error for a boxed primitive used as a schema', () => {
    expect(() => validate(new String('x') as any, 'x')).to.throw(
      instanceOf(Error, {
        message:
          'boxed primitives are not supported as schemas; use aString()/aNumber()/aBoolean()/aBigInt() or literal()',
      })
    );
  });

  it('re', () => {
    const schema = re(/test/);

    expect(validate(schema, 'test')).to.match([true]);
  });

  it('re, failed', () => {
    const schema = re(/test/);

    expect(validate(schema, 'to fail')).to.match([false, [{ path: [], code: 'regex', message: `expected /test/, got String to fail` }]]);
  });

  it('literal regexp', () => {
    const schema = literal(/test/);

    expect(validate(schema, /test/)).to.match([true]);
  });

  it('literal regexp, cross-realm', () => {
    const localRegExp = /test/;
    const foreignRegExp = runInNewContext('/test/') as RegExp;

    expect(validate(literal(localRegExp), foreignRegExp)).to.match([true]);
    expect(validate(literal(foreignRegExp), localRegExp)).to.match([true]);
  });

  it('literal regexp, failed', () => {
    const schema = literal(/test/);

    expect(validate(schema, /test 1/)).to.match([false, [{ path: [], code: 'literal', message: 'expected RegExp /test/, got RegExp /test 1/' }]]);
  });

  it('re, failed', () => {
    const schema = re(/test/);

    expect(validate(schema, 5)).to.match([false, [{ path: [], code: 'type', message: `expected string, got [object Number]` }]]);
  });
});
