import {
  allOf,
  anyOf,
  arrayOf,
  aString,
  instanceOf,
  isPrototypedBy,
  nullable,
  nullish,
  objectLike,
  objectShape,
  oneOf,
  optional,
  predicate,
  re,
} from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('function API __assert guards', () => {
  it('re rejects a non-RegExp argument', () => {
    expect(() => re(42 as any)).to.throw(instanceOf(Error, { message: 'rule must be a RegExp' }));
    expect(() => re(null as any)).to.throw(instanceOf(Error, { message: 'rule must be a RegExp' }));
  });

  it('instanceOf and isPrototypedBy reject a non-constructor argument', () => {
    expect(() => instanceOf(42 as any)).to.throw(
      instanceOf(Error, { message: 'argument must be a constructor function' })
    );
    expect(() => isPrototypedBy(42 as any)).to.throw(
      instanceOf(Error, { message: 'argument must be a constructor function' })
    );
  });

  it('predicate rejects a non-function argument', () => {
    expect(() => predicate(42 as any)).to.throw(
      instanceOf(Error, { message: 'predicate requires a function argument' })
    );
  });

  it('objectShape and objectLike reject nullish arguments', () => {
    expect(() => objectShape(null as any)).to.throw(
      instanceOf(Error, { message: 'object shape rule cannot be null or undefined' })
    );
    expect(() => objectLike(undefined as any)).to.throw(
      instanceOf(Error, { message: 'object like rule cannot be null or undefined' })
    );
  });

  it('nullish, optional and nullable reject their degenerate arguments', () => {
    expect(() => nullish(null as any)).to.throw(
      instanceOf(Error, { message: 'nullish null or undefined? interesting...' })
    );
    expect(() => optional(undefined as any)).to.throw(
      instanceOf(Error, { message: 'optional undefined? interesting...' })
    );
    expect(() => nullable(null as any)).to.throw(
      instanceOf(Error, { message: 'nullable null or undefined? interesting...' })
    );
  });

  it('oneOf, allOf and anyOf require at least two arguments', () => {
    // @ts-expect-error — a single rule is rejected at the type level
    expect(() => oneOf(aString())).to.throw(
      instanceOf(Error, { message: 'oneOf requires at least two arguments' })
    );
    // @ts-expect-error — a single rule is rejected at the type level
    expect(() => allOf(aString())).to.throw(
      instanceOf(Error, { message: 'allOf requires at least two arguments' })
    );
    // @ts-expect-error — a single rule is rejected at the type level
    expect(() => anyOf(aString())).to.throw(
      instanceOf(Error, { message: 'anyOf requires at least two arguments' })
    );
  });

  it('optional(null) is accepted as "undefined or null"', () => {
    const rule = optional(null as any);

    expect(validate(rule, undefined)).to.match([true]);
    expect(validate(rule, null)).to.match([true]);
    expect(validate(rule, 1)).to.match([false, [{ path: [], code: 'literal', message: 'expected null, got Number 1' }]]);
  });

  it('arrayOf(undefined) is accepted as "array of undefined"', () => {
    const rule = (arrayOf as any)(undefined);

    expect(validate(rule, [])).to.match([true]);
    expect(validate(rule, [undefined, undefined])).to.match([true]);
    expect(validate(rule, [1])).to.match([
      false,
      [{ path: [0], code: 'literal', message: 'expected undefined, got Number 1' }],
    ]);
  });
});
