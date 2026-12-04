import { instanceOf, isPrototypedBy } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('isPrototypedBy', () => {
  it('isPrototypedBy', () => {
    class A {}
    class B extends A {}
    const inst = new A();
    const prot = Object.create(A.prototype);
    const plain = {};

    expect(validate(isPrototypedBy(A), B)).to.match([true]);
    expect(validate(isPrototypedBy(A), inst)).to.match([true]);
    expect(validate(isPrototypedBy(A), prot)).to.match([true]);
    expect(validate(isPrototypedBy(A), plain)).to.match([false, [{ path: [], code: 'type', message: `expected object prototyped by ${A.name} got Object` }]]);
  });

  it('isPrototypedBy - rejects a non-constructable ctor with a library error', () => {
    const arrow = (() => {}) as any;

    expect(() => isPrototypedBy(arrow)).to.throw(
      instanceOf(Error, { message: 'argument must be a constructor function' })
    );
  });

  it('isPrototypedBy - does not reject a ctor whose prototype is itself a function', () => {
    const rule = isPrototypedBy(Function);

    expect(typeof rule).to.match('function');
    expect(validate(rule, Object.create(Function.prototype))).to.match([true]);
  });

  it('isPrototypedBy - null-prototype and constructor-less values do not throw', () => {
    class A {}
    const nullProto = Object.create(null);
    const constructorless = { constructor: undefined };

    expect(validate(isPrototypedBy(A), nullProto)).to.match([
      false,
      [{ path: [], code: 'type', message: `expected object prototyped by ${A.name} got <unknown>`, actual: '<unknown>' }],
    ]);
    expect(validate(isPrototypedBy(A), constructorless)).to.match([
      false,
      [{ path: [], code: 'type', message: `expected object prototyped by ${A.name} got <unknown>`, actual: '<unknown>' }],
    ]);
  });
});
