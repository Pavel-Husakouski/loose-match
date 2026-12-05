import {
  aBigInt,
  aBoolean,
  aDate,
  allOf,
  aNumber,
  anyOf,
  anything,
  array,
  arrayOf,
  aString,
  expectedOf,
  instanceOf,
  isPrototypedBy,
  literal,
  nullable,
  nullish,
  objectLike,
  objectShape,
  oneOf,
  optional,
  predicate,
  re,
  strictEqual,
  tuple,
} from '../src/expressions';
import { expect } from './@expect';

describe('expectedOf', () => {
  it('renders literals as their raw value', () => {
    expect(expectedOf(literal('x'))).to.match('x');
    expect(expectedOf(literal(7))).to.match(7);
  });

  it('renders primitive type matchers as placeholders', () => {
    expect(expectedOf(aString())).to.match('<string>');
    expect(expectedOf(aNumber())).to.match('<number>');
    expect(expectedOf(aBoolean())).to.match('<boolean>');
    expect(expectedOf(aDate())).to.match('<date>');
    expect(expectedOf(aBigInt())).to.match('<bigint>');
    expect(expectedOf(anything())).to.match('anything()');
  });

  it('renders strings with a length option structurally', () => {
    expect(expectedOf(aString({ length: 5 }))).to.match({ type: 'string', length: 5 });
  });

  it('renders regexp matchers via RegExp#toString', () => {
    expect(expectedOf(re(/^hell/))).to.match('/^hell/');
  });

  it('renders object shapes and object likes as plain objects', () => {
    expect(expectedOf(objectShape({ id: aString() }))).to.match({ id: '<string>' });
    expect(expectedOf(objectLike({ id: aNumber() }))).to.match({ id: '<number>' });
  });

  it('renders tuples, arrays and arrayOf as plain arrays', () => {
    expect(expectedOf(arrayOf(literal(7)))).to.match([7]);
    expect(expectedOf(tuple([aBoolean(), aNumber()]))).to.match(['<boolean>', '<number>']);
    expect(expectedOf(array([aString(), aString()]))).to.match(['<string>', '<string>']);
  });

  it('reflects an arrayOf length option, keeping the no-length template', () => {
    expect(expectedOf(arrayOf(aString(), { length: 2 }))).to.match(['<string>', '<string>']);
    expect(expectedOf(arrayOf(objectShape({ id: aNumber() }), { length: 2 }))).to.match([
      { id: '<number>' },
      { id: '<number>' },
    ]);
    expect(expectedOf(arrayOf(aString()))).to.match(['<string>']);
  });

  it('renders unions as tagged objects', () => {
    expect(expectedOf(oneOf('9', aNumber()))).to.match({ oneOf: ['9', '<number>'] });
    expect(expectedOf(allOf({ id: '5' }, { age: 8 }))).to.match({ allOf: [{ id: '5' }, { age: 8 }] });
    expect(expectedOf(anyOf(aString(), aNumber()))).to.match({ anyOf: ['<string>', '<number>'] });
  });

  it('renders nullability wrappers as tagged objects', () => {
    expect(expectedOf(nullable(aDate()))).to.match({ $nullable: '<date>' });
    expect(expectedOf(nullish(aBigInt()))).to.match({ $nullish: '<bigint>' });
    expect(expectedOf(optional(aBoolean()))).to.match({ $optional: '<boolean>' });
  });

  it('renders opaque matchers as strings, matching toString', () => {
    expect(expectedOf(strictEqual(42))).to.match('strictEqual(42)');
    expect(expectedOf(instanceOf(TypeError))).to.match('instanceOf(TypeError)');
    expect(expectedOf(isPrototypedBy(Error))).to.match('isPrototypedBy(Error)');
    expect(expectedOf(predicate((x: number) => x > 0))).to.match('predicate(<anonymous>)');
  });

  it('renders strictEqual values without JSON corruption', () => {
    expect(expectedOf(strictEqual(1n))).to.match('strictEqual(1n)');
    expect(expectedOf(strictEqual(NaN))).to.match('strictEqual(NaN)');
    expect(expectedOf(strictEqual(Infinity))).to.match('strictEqual(Infinity)');
    expect(expectedOf(strictEqual(Symbol('s')))).to.match('strictEqual(Symbol(s))');
    expect(expectedOf(strictEqual(/x/g))).to.match('strictEqual(/x/g)');
    expect(expectedOf(strictEqual(-0))).to.match('strictEqual(-0)');
  });

  it('renders a named predicate with an optional message', () => {
    const isEven = (x: number) => x % 2 === 0;

    expect(expectedOf(predicate(isEven))).to.match('predicate(isEven)');
    expect(expectedOf(predicate(isEven, 'must be even'))).to.match('predicate(isEven, "must be even")');
  });

  it('renders instanceOf with an extra shape structurally', () => {
    expect(expectedOf(instanceOf(TypeError, { message: re(/^boom/) }))).to.match({
      message: '/^boom/',
    });
  });

  it('composes nested descriptors', () => {
    expect(expectedOf(objectShape({ list: arrayOf(aNumber()) }))).to.match({ list: ['<number>'] });
    expect(expectedOf(arrayOf(objectShape({ id: aString() })))).to.match([{ id: '<string>' }]);
  });

  it('accepts bare literals and object schemas through __toExpression', () => {
    expect(expectedOf('bare')).to.match('bare');
    expect(expectedOf({ id: '5' })).to.match({ id: '5' });
  });
});
