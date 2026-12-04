import { aNumber, arrayOf, aString, literal, nullable, objectShape, oneOf, predicate } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('object', () => {
  it('objectShape with null property', () => {
    const schema = objectShape({
      test: null,
    });

    expect(validate(schema, { test: null })).to.match([true]);
    expect(validate(schema, { test: undefined })).to.match([false, [{ path: ['test'], code: 'literal', message: 'expected null, got undefined' }]]);
    expect(validate(schema, {})).to.match([false, [{ path: ['test'], code: 'literal', message: 'expected null, got undefined' }]]);
  });

  it('objectShape with undefined property', () => {
    const schema = objectShape({
      test: undefined,
    });

    expect(validate(schema, {})).to.match([true]);
    expect(validate(schema, { test: undefined })).to.match([true]);
    expect(validate(schema, { test: null })).to.match([false, [{ path: ['test'], code: 'literal', message: 'expected undefined, got null' }]]);
  });

  it('objectShape validation with null input', () => {
    const schema = objectShape({
      test: 'a test',
    });

    expect(validate(schema, null)).to.match([false, [{ path: [], code: 'type', message: 'expected object, got null' }]]);
  });

  it('objectShape validation with non-object input', () => {
    const schema = objectShape({
      test: 'value',
    });

    expect(validate(schema, 'string')).to.match([false, [{ path: [], code: 'type', message: 'expected object, got String string' }]]);
    expect(validate(schema, 123)).to.match([false, [{ path: [], code: 'type', message: 'expected object, got Number 123' }]]);
    expect(validate(schema, [])).to.match([false, [{ path: [], code: 'type', message: 'expected object, got [object Array]' }]]);
    expect(validate(schema, undefined)).to.match([false, [{ path: [], code: 'type', message: 'expected object, got undefined' }]]);
  });

  it('objectShape with invalid date property', () => {
    const schema = objectShape({ id: aString() });

    expect(validate(schema, { id: new Date(NaN) })).to.match([
      false,
      [{ path: ['id'], code: 'type', message: 'expected a string, got [object Date]' }],
    ]);
  });

  it('objectShape with invalid date against a literal', () => {
    const schema = objectShape({ id: literal('x') });

    expect(validate(schema, { id: new Date(NaN) })).to.match([
      false,
      [{ path: ['id'], code: 'literal', message: 'expected String x, got Date Invalid Date' }],
    ]);
  });

  it('objectShape with literal string validation', () => {
    const schema = objectShape({
      test: literal('test'),
    });

    expect(validate(schema, { test: 'test' })).to.match([true]);
    expect(validate(schema, { test: 5 })).to.match([false, [{ path: ['test'], code: 'literal', message: `expected String test, got Number 5` }]]);
    expect(validate(schema, { test: 'wrong' })).to.match([false, [{ path: ['test'], code: 'literal', message: `expected String test, got String wrong` }]]);
  });

  it('objectShape with array property validation', () => {
    const schema = objectShape({
      test: ['test', 'another test'],
    });

    expect(validate(schema, { test: ['test', 'another test'] })).to.match([true]);
    expect(validate(schema, { test: ['test', 'another test', 'one more test'] })).to.match([
      false,
      [{ path: ['test'], code: 'arity', message: `expected array of 2 items, got 3` }],
    ]);
    expect(validate(schema, { test: ['test', 'wrong'] })).to.match([
      false,
      [{ path: ['test', 1], code: 'literal', message: `expected String another test, got String wrong` }],
    ]);
    expect(validate(schema, { test: ['test'] })).to.match([
      false,
      [{ path: ['test', 1], code: 'literal', message: `expected String another test, got undefined` }],
    ]);
  });

  it('objectShape with multiple properties', () => {
    const schema = objectShape({
      id: 9,
      name: 'John',
      active: true,
    });

    expect(validate(schema, { id: 9, name: 'John', active: true })).to.match([true]);
    expect(validate(schema, { id: 10, name: 'John', active: true })).to.match([
      false,
      [{ path: ['id'], code: 'literal', message: 'expected Number 9, got Number 10' }],
    ]);
    expect(validate(schema, { id: 9, name: 'Jane', active: true })).to.match([
      false,
      [{ path: ['name'], code: 'literal', message: 'expected String John, got String Jane' }],
    ]);
    expect(validate(schema, { id: 9, name: 'John', active: false })).to.match([
      false,
      [{ path: ['active'], code: 'literal', message: 'expected Boolean true, got Boolean false' }],
    ]);
  });

  it('objectShape with missing required properties', () => {
    const schema = objectShape({
      required: 'value',
      alsoRequired: 42,
    });

    expect(validate(schema, {})).to.match([false, [{ path: ['required'], code: 'literal', message: 'expected String value, got undefined' }]]);
    expect(validate(schema, { required: 'value' })).to.match([
      false,
      [{ path: ['alsoRequired'], code: 'literal', message: 'expected Number 42, got undefined' }],
    ]);
  });

  it('objectShape with extra properties (should pass)', () => {
    const schema = objectShape({
      test: 'value',
    });

    expect(validate(schema, { test: 'value', extra: 'ignored' })).to.match([true]);
  });

  it('plain object validation with nullable property', () => {
    const schema = {
      id: 9,
      title: nullable(3),
      items: [1, 2, 3, '4'],
    };

    expect(validate(schema, { id: 9, title: null, items: [1, 2, 3, '4'] })).to.match([true]);
    expect(validate(schema, { id: 9, title: 3, items: [1, 2, 3, '4'] })).to.match([true]);
    expect(validate(schema, { id: 9, title: undefined, items: [1, 2, 3, '4'] })).to.match([
      false,
      [{ path: ['title'], code: 'literal', message: 'expected Number 3, got undefined' }],
    ]);
  });

  it('plain object validation with complex nested structure', () => {
    const schema = {
      id: 9,
      title: nullable(arrayOf(aString())),
      items: [1, 2, 3, '4'],
    };

    expect(validate(schema, { id: 9, title: ['valid', 'strings'], items: [1, 2, 3, '4'] })).to.match([true]);
    expect(validate(schema, { id: 9, title: ['3', new Date()], items: [1, 2, 3, '4'] })).to.match([
      false,
      [{ path: ['title', 1], code: 'type', message: 'expected a string, got [object Date]' }],
    ]);
  });

  it('prefixes nested oneOf union branch paths with the property path', () => {
    const schema = objectShape({ x: oneOf(aString(), aNumber()) });

    expect(validate(schema, { x: true })).to.match([
      false,
      [
        {
          path: ['x'],
          code: 'union',
          message: 'expected one of 2 rules, got 0 matches',
          unionErrors: [
            [{ path: ['x'], code: 'type', message: 'expected a string, got [object Boolean]' }],
            [{ path: ['x'], code: 'type', message: 'expected a number, got [object Boolean]' }],
          ],
        },
      ],
    ]);
  });

  it('objectShape with an own hasOwnProperty key does not call it as a guard', () => {
    const schema = objectShape({ hasOwnProperty: 1 } as any);

    expect(validate(schema, {})).to.match([
      false,
      [{ path: ['hasOwnProperty'], code: 'literal', message: 'expected Number 1, got function hasOwnProperty' }],
    ]);
  });

  it('objectShape supports a null-prototype schema object', () => {
    const rule = Object.create(null);
    rule.test = literal('value');

    const schema = objectShape(rule as any);

    expect(validate(schema, { test: 'value' })).to.match([true]);
    expect(validate(schema, { test: 'other' })).to.match([
      false,
      [{ path: ['test'], code: 'literal', message: 'expected String value, got String other' }],
    ]);
  });

  it('objectShape with a predicate under hasOwnProperty calls it once with the value', () => {
    const calls: unknown[][] = [];
    const pred = predicate((...args: unknown[]) => {
      calls.push(args);

      return args[0] === 5;
    });

    const schema = objectShape({ hasOwnProperty: pred } as any);

    expect(validate(schema, { hasOwnProperty: 5 })).to.match([true]);
    expect(calls).to.match([[5]]);
  });

  it('objectShape with nested objects', () => {
    const schema = objectShape({
      user: {
        name: 'John',
        age: 30,
      },
      metadata: {
        version: 1,
      },
    });

    expect(
      validate(schema, {
        user: { name: 'John', age: 30 },
        metadata: { version: 1 },
      })
    ).to.match([true]);
    expect(
      validate(schema, {
        user: { name: 'Jane', age: 30 },
        metadata: { version: 1 },
      })
    ).to.match([false, [{ path: ['user', 'name'], code: 'literal', message: 'expected String John, got String Jane' }]]);
  });
});
