import { Issue } from '../src';
import { aNumber, aString, arrayOf, diffOf, literal, nullable, objectShape, oneOf, optional, re, toFunction } from '../src/expressions';
import { expect } from './@expect';

function failuresOf(schema: any, actual: any): Issue[] {
  const result = toFunction(schema)(actual);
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
    const schema = objectShape({ id: aString() });
    const actual = { id: 42 };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'id\n- expected: <string>\n+ actual: 42'
    );
  });

  it('renders a nested object mismatch with a dotted path', () => {
    const schema = objectShape({ body: objectShape({ username: aString() }) });
    const actual = { body: { username: 42 } };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'body.username\n- expected: <string>\n+ actual: 42'
    );
  });

  it('renders an array index mismatch', () => {
    const schema = arrayOf(aNumber());
    const actual = [1, 'x', 3];

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      '[1]\n- expected: <number>\n+ actual: x'
    );
  });

  it('renders a missing key as an undefined actual', () => {
    const schema = objectShape({ id: aNumber() });
    const actual = {};

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'id\n- expected: <number>\n+ actual: undefined'
    );
  });

  it('joins multiple issues with a blank line in schema order', () => {
    const schema = objectShape({ a: aNumber(), b: aString() });
    const actual = { a: 'x', b: 42 };
    const issues = [
      ...failuresOf(objectShape({ a: aNumber() }), actual),
      ...failuresOf(objectShape({ b: aString() }), actual),
    ];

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
    const schema = objectShape({
      profile: objectShape({ contact: nullable(objectShape({ email: re(/^.+@.+$/) })) }),
    });
    const actual = { profile: { contact: { email: 'alice' } } };

    expect(diffOf(schema, actual, failuresOf(schema, actual))).to.match(
      'profile.contact?.email\n- expected: /^.+@.+$/\n+ actual: alice'
    );
  });

  it('marks a leaf nullable/optional segment with ?', () => {
    const nullableSchema = objectShape({ id: nullable(aNumber()) });
    expect(diffOf(nullableSchema, { id: 'x' }, failuresOf(nullableSchema, { id: 'x' }))).to.match(
      'id?\n- expected: <number>\n+ actual: x'
    );

    const optionalSchema = objectShape({ id: optional(aNumber()) });
    expect(diffOf(optionalSchema, { id: 'x' }, failuresOf(optionalSchema, { id: 'x' }))).to.match(
      'id?\n- expected: <number>\n+ actual: x'
    );
  });
});
