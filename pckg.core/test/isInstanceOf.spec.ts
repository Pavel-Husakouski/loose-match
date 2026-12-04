import { instanceOf } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('instanceOf', () => {
  it('instanceOf - basic instance and non-instance', () => {
    class A {}
    const inst = new A();
    expect(validate(instanceOf(A), inst)).to.match([true]);
    expect(validate(instanceOf(A), {})).to.match([false, [{ path: [], code: 'type', message: `expected instanceof ${A.name} got instanceof Object` }]]);
  });

  it('instanceOf - with explicit schema on instance', () => {
    class A {
      constructor(public name: string) {}
    }
    const inst = new A('x');
    expect(validate(instanceOf(A, { name: 'x' }), inst)).to.match([true]);
    expect(validate(instanceOf(A, { name: 'y' }), inst)).to.match([false, [{ path: ['name'], code: 'literal', message: 'expected String y, got String x' }]]);
  });

  it('instanceOf - explicit schema on non-instance fails (no duck-typing when schema provided)', () => {
    class A {
      constructor(public name: string) {}
    }
    const plain = { name: 'x' };
    expect(validate(instanceOf(A, { name: 'x' }), plain)).to.match([
      false,
      [{ path: [], code: 'type', message: `expected instanceof ${A.name} got instanceof Object` }],
    ]);
  });

  it('instanceOf RegExp', () => {
    const patter = instanceOf(RegExp, { source: '^test$' });
    expect(validate(patter, /^test$/)).to.match([true]);
    expect(validate(patter, /test/)).to.match([false, [{ path: ['source'], code: 'literal', message: 'expected String ^test$, got String test' }]]);
    expect(validate(patter, {})).to.match([false, [{ path: [], code: 'type', message: 'expected instanceof RegExp got instanceof Object' }]]);
  });

  it('instanceOf - rejects a non-constructable ctor with a library error', () => {
    const arrow = (() => {}) as any;

    expect(() => instanceOf(arrow)).to.throw(
      instanceOf(Error, { message: 'argument must be a constructor function' })
    );
  });

  it('instanceOf - accepts Function, whose prototype is itself a function', () => {
    expect(validate(instanceOf(Function), function named() {})).to.match([true]);
    expect(validate(instanceOf(Function), () => {})).to.match([true]);
  });

  it('instanceOf - null-prototype and constructor-less values do not throw', () => {
    class A {}
    const nullProto = Object.create(null);
    const constructorless = { constructor: undefined };

    expect(validate(instanceOf(A), nullProto)).to.match([
      false,
      [{ path: [], code: 'type', message: `expected instanceof ${A.name} got instanceof <unknown>`, actual: '<unknown>' }],
    ]);
    expect(validate(instanceOf(A), constructorless)).to.match([
      false,
      [{ path: [], code: 'type', message: `expected instanceof ${A.name} got instanceof <unknown>`, actual: '<unknown>' }],
    ]);
  });
});
