import { Issue } from '../src';
import {
  aNumber,
  aString,
  arrayOf,
  diffOf,
  instanceOf,
  literal,
  nullable,
  nullish,
  objectShape,
  oneOf,
  optional,
  re,
  toFunction,
  __toExpression,
} from '../src';
import { expect } from './@expect';

function failuresOf(schema: any, actual: any): Issue[] {
  const result = toFunction(__toExpression(schema))(actual);

  return (result as [false, Issue[]])[1];
}

describe('diffOf', () => {
  it('renders a top-level literal mismatch', () => {
    expect(diffOf(literal(7), 8, failuresOf(literal(7), 8))).to.match('- expected: 7\n+ actual: 8');
  });

  it('renders a top-level type mismatch', () => {
    expect(diffOf(aString(), 42, failuresOf(aString(), 42))).to.match('- expected: <string>\n+ actual: 42');
  });

  it('renders an object property mismatch', () => {
    const schema = { id: aString() };
    const actual = { id: 42 };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match('id\n- expected: <string>\n+ actual: 42');
  });

  it('renders a nested object mismatch with a dotted path', () => {
    const schema = { body: { username: aString() } };
    const actual = { body: { username: 42 } };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'body.username\n- expected: <string>\n+ actual: 42'
    );
  });

  it('renders an array index mismatch', () => {
    const schema = arrayOf(aNumber());
    const actual = [1, 'x', 3];

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match('[1]\n- expected: <number>\n+ actual: x');
  });

  it('renders nested array indices without dots between brackets', () => {
    const schema = arrayOf(arrayOf(aNumber()));
    const actual = [[1], [1, 2, 'x']];

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      '[1][2]\n- expected: <number>\n+ actual: x'
    );
  });

  it('renders an array index under a property without a dot before the bracket', () => {
    const schema = { list: arrayOf(aNumber()) };
    const actual = { list: [1, 'x'] };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'list[1]\n- expected: <number>\n+ actual: x'
    );
  });

  it('renders a nested per-element mismatch for arrayOf with a length', () => {
    const schema = arrayOf(objectShape({ id: aNumber() }), { length: 2 });
    const actual = [{ id: 1 }, { id: 'x' }];

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      '[1].id\n- expected: <number>\n+ actual: x'
    );
  });

  it('renders a mixed path with dots and brackets', () => {
    const schema = { a: { b: arrayOf({ c: aNumber() }) } };
    const actual = { a: { b: [{ c: 1 }, { c: 'x' }] } };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'a.b[1].c\n- expected: <number>\n+ actual: x'
    );
  });

  it('renders a missing key as an undefined actual', () => {
    const schema = { id: aNumber() };
    const actual = {};

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'id\n- expected: <number>\n+ actual: undefined'
    );
  });

  it('joins multiple issues with a blank line in schema order', () => {
    const schema = { a: aNumber(), b: aString() };
    const actual = { a: 'x', b: 42 };
    const issues = [...failuresOf({ a: aNumber() }, actual), ...failuresOf({ b: aString() }, actual)];

    expect(diffOf(schema, actual, issues)).to.match(
      'a\n- expected: <number>\n+ actual: x\n\nb\n- expected: <string>\n+ actual: 42'
    );
  });

  it('renders a union descriptor as a JSON tagged object', () => {
    const schema = oneOf('9', aNumber());
    const actual = true;

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      '- expected: {"oneOf":["9","<number>"]}\n+ actual: true'
    );
  });

  it('pierces a nullable wrapper and marks the segment with ?', () => {
    const schema = {
      profile: { contact: nullable({ email: re(/^.+@.+$/) }) },
    };
    const actual = { profile: { contact: { email: 'alice' } } };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'profile.contact?.email\n- expected: /^.+@.+$/\n+ actual: alice'
    );
  });

  it('renders a concrete expected and actual for instanceOf with an extra rule', () => {
    const schema = instanceOf(Error, { message: re(/x/) });
    const actual = new Error('nope');

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'message\n- expected: /x/\n+ actual: nope'
    );
  });

  it('marks a leaf nullable/optional segment with ?', () => {
    const nullableSchema = { id: nullable(aNumber()) };
    expect(diffOf(nullableSchema, { id: 'x' }, failuresOf(nullableSchema, { id: 'x' }))).to.match(
      'id?\n- expected: <number>\n+ actual: x'
    );

    const optionalSchema = { id: optional(aNumber()) };
    expect(diffOf(optionalSchema, { id: 'x' }, failuresOf(optionalSchema, { id: 'x' }))).to.match(
      'id?\n- expected: <number>\n+ actual: x'
    );
  });

  it('does not strip a real field named nullable/optional/nullish', () => {
    for (const key of ['nullable', 'optional', 'nullish'] as const) {
      const schema = objectShape({ a: { [key]: 'x' } } as any);
      const actual = { a: { [key]: 'y' } };

      expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
        `a.${key}\n- expected: x\n+ actual: y`
      );
    }
  });

  it('still pierces a real nullish wrapper and marks the segment with ?', () => {
    const schema = { id: nullish(aNumber()) };

    expect(diffOf(schema, { id: 'x' }, failuresOf(schema, { id: 'x' }))).to.match(
      'id?\n- expected: <number>\n+ actual: x'
    );
  });
});
