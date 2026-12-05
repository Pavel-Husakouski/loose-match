import { runInNewContext } from 'node:vm';
import { Json, serialize } from '../src';
import { expect } from './@expect';

const keysOf = (value: Json): string[] =>
  typeof value === 'object' && value !== null && !Array.isArray(value) ? Object.keys(value) : [];

describe('serialize', () => {
  it('passes primitives through', () => {
    expect(serialize(null)).to.match(null);
    expect(serialize(true)).to.match(true);
    expect(serialize(42)).to.match(42);
    expect(serialize('x')).to.match('x');
  });

  it('renders undefined as a string', () => {
    expect(serialize(undefined)).to.match('undefined');
  });

  it('keeps an undefined own key distinct from a missing key', () => {
    const withKey = serialize({ a: undefined });
    const withoutKey = serialize({});

    expect(withKey).to.match({ a: 'undefined' });
    expect(keysOf(withKey)).to.match(['a']);

    expect(withoutKey).to.match({});
    expect(keysOf(withoutKey)).to.match([]);
  });

  it('distinguishes a sparse hole from an explicit undefined element', () => {
    const sparse = [, 1];
    const explicitUndefined = [undefined, 1];

    expect(serialize(sparse)).to.match(['[hole]', 1]);
    expect(serialize(explicitUndefined)).to.match(['undefined', 1]);
    expect(JSON.stringify(serialize(sparse)) !== JSON.stringify(serialize(explicitUndefined))).to.match(true);
  });

  it('renders non-finite numbers as descriptive strings', () => {
    expect(serialize(NaN)).to.match('NaN');
    expect(serialize(Infinity)).to.match('Infinity');
    expect(serialize(-Infinity)).to.match('-Infinity');
  });

  it('renders bigint with an n suffix', () => {
    expect(serialize(7n)).to.match('7n');
  });

  it('renders dates as ISO strings and invalid dates as a sentinel', () => {
    expect(serialize(new Date(0))).to.match('1970-01-01T00:00:00.000Z');
    expect(serialize(new Date(NaN))).to.match('Invalid Date');
  });

  it('renders regexps via RegExp#toString', () => {
    expect(serialize(/abc/gi)).to.match('/abc/gi');
  });

  it('serializes cross-realm Date, RegExp and Error like their local counterparts', () => {
    const localDate = new Date(0);
    const foreignDate = runInNewContext('new Date(0)') as Date;
    expect(serialize(foreignDate)).to.match(serialize(localDate));
    expect(serialize(foreignDate)).to.match('1970-01-01T00:00:00.000Z');

    const localRegExp = /abc/gi;
    const foreignRegExp = runInNewContext('/abc/gi') as RegExp;
    expect(serialize(foreignRegExp)).to.match(serialize(localRegExp));
    expect(serialize(foreignRegExp)).to.match('/abc/gi');

    const foreignError = runInNewContext('new TypeError("boom")') as Error;
    expect(serialize(foreignError)).to.match({ name: 'TypeError', message: 'boom' });
  });

  it('serializes nested objects and arrays structurally', () => {
    expect(serialize({ id: 1, tags: ['a', 'b'] })).to.match({ id: 1, tags: ['a', 'b'] });
  });

  it('preserves own enumerable symbol keys with a descriptive prefix', () => {
    const hidden = Symbol('hidden');
    const result = serialize({ [hidden]: 1, visible: 2 }) as Record<string, unknown>;

    expect('[Symbol(hidden)]' in result).to.match(true);
    expect(result).to.match({ visible: 2, '[Symbol(hidden)]': 1 });
    expect(Object.getOwnPropertySymbols(result)).to.match([]);
  });

  it('omits non-enumerable symbol keys', () => {
    const value: Record<symbol, unknown> = {};
    Object.defineProperty(value, Symbol('private'), { value: 1, enumerable: false });

    expect(serialize(value)).to.match({});
  });

  it('reports an active ancestor as circular', () => {
    const o: any = { a: 1 };
    o.self = o;

    expect(serialize(o)).to.match({ a: 1, self: '[Circular]' });
  });

  it('serializes a shared but non-circular reference in each branch', () => {
    const s = { a: 1 };

    expect(serialize([s, s])).to.match([{ a: 1 }, { a: 1 }]);
  });

  it('renders functions descriptively', () => {
    expect(serialize(function isEven() {})).to.match('[Function: isEven]');
    expect(serialize(() => {})).to.match('[Function: <anonymous>]');
  });

  it('renders symbols descriptively', () => {
    expect(serialize(Symbol('x'))).to.match('Symbol(x)');
  });

  it('serializes errors structurally as name and message', () => {
    expect(serialize(new TypeError('boom'))).to.match({ name: 'TypeError', message: 'boom' });
    expect(serialize(new Error('nope'))).to.match({ name: 'Error', message: 'nope' });
  });

  it('merges own enumerable properties into a serialized error', () => {
    const err = new Error('nope');
    (err as any).code = 'E1';

    expect(serialize(err)).to.match({ name: 'Error', message: 'nope', code: 'E1' });
  });

  it('preserves own enumerable symbol keys on an error', () => {
    const marked = Symbol('marked');
    const err = new Error('nope') as any;
    err[marked] = true;

    const result = serialize(err) as Record<string, unknown>;

    expect('[Symbol(marked)]' in result).to.match(true);
    expect(result).to.match({ name: 'Error', message: 'nope', '[Symbol(marked)]': true });
  });

  it('guards cyclic errors', () => {
    const err: any = new Error('nope');
    err.self = err;

    expect(serialize(err)).to.match({ name: 'Error', message: 'nope', self: '[Circular]' });
  });

  it('preserves an own __proto__ key on an error without polluting', () => {
    const err = new Error('nope') as any;
    Object.defineProperty(err, '__proto__', {
      value: { polluted: true },
      enumerable: true,
      writable: true,
      configurable: true,
    });

    const result = serialize(err) as any;

    expect(Object.prototype.hasOwnProperty.call(result, '__proto__')).to.match(true);
    expect(Object.getOwnPropertyDescriptor(result, '__proto__')?.value).to.match({ polluted: true });
    expect(Object.getPrototypeOf(result) === Object.prototype).to.match(true);
    expect('polluted' in result).to.match(false);
  });

  it('preserves an own __proto__ key without polluting the result prototype', () => {
    const input = JSON.parse('{"__proto__": {"polluted": true}}') as Record<string, unknown>;
    const result = serialize(input) as any;

    expect(Object.prototype.hasOwnProperty.call(result, '__proto__')).to.match(true);
    expect(Object.getOwnPropertyDescriptor(result, '__proto__')?.value).to.match({ polluted: true });
    expect(Object.keys(result)).to.match(['__proto__']);
    expect(Object.getPrototypeOf(result) === Object.prototype).to.match(true);
    expect('polluted' in result).to.match(false);
  });

  it('serializes a normal object as before', () => {
    const result = serialize({ a: 1 });

    expect(result).to.match({ a: 1 });
    expect(keysOf(result)).to.match(['a']);
    expect(Object.getPrototypeOf(result) === Object.prototype).to.match(true);
  });
});
