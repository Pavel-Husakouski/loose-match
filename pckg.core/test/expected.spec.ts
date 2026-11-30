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

// `expect(...).to.match` is typed for validation results; expected descriptors are
// plain schemas, hence the `as any` on the expected side of each assertion.
describe('expectedOf', () => {
  it('renders literals as their raw value', () => {
    expect(expectedOf(literal('x'))).to.match('x' as any);
    expect(expectedOf(literal(7))).to.match(7 as any);
  });

  it('renders primitive type matchers as placeholders', () => {
    expect(expectedOf(aString())).to.match('<string>' as any);
    expect(expectedOf(aNumber())).to.match('<number>' as any);
    expect(expectedOf(aBoolean())).to.match('<boolean>' as any);
    expect(expectedOf(aDate())).to.match('<date>' as any);
    expect(expectedOf(aBigInt())).to.match('<bigint>' as any);
    expect(expectedOf(anything())).to.match('anything()' as any);
  });

  it('renders strings with a length option structurally', () => {
    expect(expectedOf(aString({ length: 5 }))).to.match({ type: 'string', length: 5 } as any);
  });

  it('renders regexp matchers via RegExp#toString', () => {
    expect(expectedOf(re(/^hell/))).to.match('/^hell/' as any);
  });

  it('renders object shapes and object likes as plain objects', () => {
    expect(expectedOf(objectShape({ id: aString() }))).to.match({ id: '<string>' } as any);
    expect(expectedOf(objectLike({ id: aNumber() }))).to.match({ id: '<number>' } as any);
  });

  it('renders tuples, arrays and arrayOf as plain arrays', () => {
    expect(expectedOf(arrayOf(literal(7)))).to.match([7] as any);
    expect(expectedOf(tuple([aBoolean(), aNumber()]))).to.match(['<boolean>', '<number>'] as any);
    expect(expectedOf(array([aString(), aString()]))).to.match(['<string>', '<string>'] as any);
  });

  it('renders unions as tagged objects', () => {
    expect(expectedOf(oneOf('9', aNumber()))).to.match({ oneOf: ['9', '<number>'] } as any);
    expect(expectedOf(allOf({ id: '5' }, { age: 8 }))).to.match({ allOf: [{ id: '5' }, { age: 8 }] } as any);
    expect(expectedOf(anyOf(aString(), aNumber()))).to.match({ anyOf: ['<string>', '<number>'] } as any);
  });

  it('renders nullability wrappers as tagged objects', () => {
    expect(expectedOf(nullable(aDate()))).to.match({ nullable: '<date>' } as any);
    expect(expectedOf(nullish(aBigInt()))).to.match({ nullish: '<bigint>' } as any);
    expect(expectedOf(optional(aBoolean()))).to.match({ optional: '<boolean>' } as any);
  });

  it('renders opaque matchers as strings, matching toString', () => {
    expect(expectedOf(strictEqual(42))).to.match('strictEqual(42)' as any);
    expect(expectedOf(instanceOf(TypeError))).to.match('instanceOf(TypeError)' as any);
    expect(expectedOf(isPrototypedBy(Error))).to.match('isPrototypedBy(Error)' as any);
    expect(expectedOf(predicate((x: number) => x > 0))).to.match('predicate(<anonymous>)' as any);
  });

  it('renders a named predicate with an optional message', () => {
    const isEven = (x: number) => x % 2 === 0;

    expect(expectedOf(predicate(isEven))).to.match('predicate(isEven)' as any);
    expect(expectedOf(predicate(isEven, 'must be even'))).to.match('predicate(isEven, "must be even")' as any);
  });

  it('renders instanceOf with an extra shape', () => {
    expect(expectedOf(instanceOf(TypeError, { message: re(/^boom/) }))).to.match(
      'instanceOf(TypeError, { message: /^boom/ })' as any
    );
  });

  it('composes nested descriptors', () => {
    expect(expectedOf(objectShape({ list: arrayOf(aNumber()) }))).to.match({ list: ['<number>'] } as any);
    expect(expectedOf(arrayOf(objectShape({ id: aString() })))).to.match([{ id: '<string>' }] as any);
  });

  it('accepts bare literals and object schemas through __toExpression', () => {
    expect(expectedOf('bare' as any)).to.match('bare' as any);
    expect(expectedOf({ id: '5' } as any)).to.match({ id: '5' } as any);
  });
});
