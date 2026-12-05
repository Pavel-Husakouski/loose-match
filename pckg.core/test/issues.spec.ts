import { describe, it } from 'mocha';
import {
  aNumber,
  anyOf,
  array,
  aString,
  instanceOf,
  literal,
  objectShape,
  oneOf,
  predicate,
  re,
  strictEqual,
  tuple,
} from '../src/functions';
import { formatIssues, validate } from '../src';
import { expect } from './@expect';

describe('issues', () => {
  it('threads nested object property paths', () => {
    const schema = objectShape({ body: { username: 'admin' } });

    expect(validate(schema, { body: { username: 'guest' } })).to.match([
      false,
      [
        {
          path: ['body', 'username'],
          code: 'literal',
          message: 'expected String admin, got String guest',
          expected: 'admin',
          actual: 'guest',
        },
      ],
    ]);
  });

  it('threads array and tuple indices into the path', () => {
    const tupleRule = tuple([literal('a'), literal('b')]);

    expect(validate(tupleRule, ['a', 'c'])).to.match([
      false,
      [
        {
          path: [1],
          code: 'literal',
          message: 'expected String b, got String c',
          expected: 'b',
          actual: 'c',
        },
      ],
    ]);

    const arrayRule = array([aString()]);

    expect(validate(arrayRule, [42])).to.match([
      false,
      [{ path: [0], code: 'type', message: 'expected a string, got [object Number]' }],
    ]);
  });

  it('records raw expected and actual values for value-comparing rules', () => {
    expect(validate(literal(5), 6)).to.match([
      false,
      [
        {
          path: [],
          code: 'literal',
          message: 'expected Number 5, got Number 6',
          expected: 5,
          actual: 6,
        },
      ],
    ]);

    const target = { id: 1 };
    const other = { id: 2 };

    expect(validate(strictEqual(target), other)).to.match([
      false,
      [
        {
          path: [],
          code: 'ref',
          message: 'expected strict equals [object Object], got [object Object]',
          expected: strictEqual(target),
          actual: strictEqual(other),
        },
      ],
    ]);

    const pattern = /^test/;

    expect(validate(re(pattern), 'nope')).to.match([
      false,
      [
        {
          path: [],
          code: 'regex',
          message: 'expected /^test/, got String nope',
          expected: strictEqual(pattern),
          actual: 'nope',
        },
      ],
    ]);

    function isEven(n: number) {
      return n % 2 === 0;
    }

    expect(validate(predicate(isEven), 3)).to.match([
      false,
      [
        {
          path: [],
          code: 'predicate',
          message: 'predicate failed for Number 3',
          expected: 'isEven',
          actual: 3,
        },
      ],
    ]);

    class Widget {}

    expect(validate(instanceOf(Widget), {})).to.match([
      false,
      [
        {
          path: [],
          code: 'type',
          message: 'expected instanceof Widget got instanceof Object',
          expected: 'Widget',
          actual: 'Object',
        },
      ],
    ]);
  });

  it('attaches one issue list per branch to oneOf union errors', () => {
    const schema = oneOf({ kind: 'a' }, { kind: 'b' });

    expect(validate(schema, { other: 1 })).to.match([
      false,
      [
        {
          path: [],
          code: 'union',
          message: 'expected one of 2 rules, got 0 matches',
          unionErrors: [
            [
              {
                path: ['kind'],
                code: 'literal',
                message: 'expected String a, got undefined',
                expected: 'a',
                actual: undefined,
              },
            ],
            [
              {
                path: ['kind'],
                code: 'literal',
                message: 'expected String b, got undefined',
                expected: 'b',
                actual: undefined,
              },
            ],
          ],
        },
      ],
    ]);
  });

  it('prefixes nested union branch paths recursively', () => {
    const schema = objectShape({ x: oneOf(aString(), oneOf(aNumber(), literal(true))) });

    expect(validate(schema, { x: false })).to.match([
      false,
      [
        {
          path: ['x'],
          code: 'union',
          message: 'expected one of 2 rules, got 0 matches',
          unionErrors: [
            [{ path: ['x'], code: 'type', message: 'expected a string, got [object Boolean]' }],
            [
              {
                path: ['x'],
                code: 'union',
                message: 'expected one of 2 rules, got 0 matches',
                unionErrors: [
                  [{ path: ['x'], code: 'type', message: 'expected a number, got [object Boolean]' }],
                  [
                    {
                      path: ['x'],
                      code: 'literal',
                      message: 'expected Boolean true, got Boolean false',
                    },
                  ],
                ],
              },
            ],
          ],
        },
      ],
    ]);
  });

  it('attaches one issue list per branch to anyOf union errors', () => {
    const schema = anyOf(literal(1), literal(2));

    expect(validate(schema, 3)).to.match([
      false,
      [
        {
          path: [],
          code: 'union',
          message: 'expected at least one of 2 rules, got 0 matches',
          unionErrors: [
            [
              {
                path: [],
                code: 'literal',
                message: 'expected Number 1, got Number 3',
                expected: 1,
                actual: 3,
              },
            ],
            [
              {
                path: [],
                code: 'literal',
                message: 'expected Number 2, got Number 3',
                expected: 2,
                actual: 3,
              },
            ],
          ],
        },
      ],
    ]);
  });

  it('keeps the oneOf multiple-match message and marks it as a union issue', () => {
    const schema = oneOf(aString(), literal('x'));

    expect(validate(schema, 'x')).to.match([
      false,
      [
        {
          path: [],
          code: 'union',
          message: 'expected one of 2 rules, got multiple matches at index 1',
        },
      ],
    ]);
  });

  it('formats paths with the same syntax as formatPath / diffOf', () => {
    const format = (path: PropertyKey[], message = 'boom') =>
      formatIssues([{ path, code: 'type', message }]);

    expect(format(['id', 0], 'expected a number')).to.match('id[0] expected a number');
    expect(format([0, 2])).to.match('[0][2] boom');
    expect(format(['id'])).to.match('id boom');
    expect(format(['a', 'b'])).to.match('a.b boom');
    expect(format([0, 'id'])).to.match('[0].id boom');
    expect(format([])).to.match('boom');
  });

  it('joins multiple issues with "; "', () => {
    expect(
      formatIssues([
        { path: ['id', 0], code: 'type', message: 'expected a number' },
        { path: ['name'], code: 'type', message: 'expected a string' },
      ])
    ).to.match('id[0] expected a number; name expected a string');
  });
});
