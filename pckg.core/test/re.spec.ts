import { runInNewContext } from 'node:vm';
import { instanceOf, re } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('re', () => {
  it('re', () => {
    expect(validate(re(/^test/), 'test')).to.match([true]);
    expect(validate(re(/^test/), 'not-test')).to.match([false, [{ path: [], code: 'regex', message: 'expected /^test/, got String not-test' }]]);
    expect(validate(re(/^test/), 123)).to.match([false, [{ path: [], code: 'type', message: 'expected string, got [object Number]' }]]);
  });

  it('rejects stateful regexes at rule creation', () => {
    expect(() => re(/a/g)).to.throw(
      instanceOf(Error, { message: 'stateful regex (/g or /y) is not supported' })
    );
    expect(() => re(/a/y)).to.throw(
      instanceOf(Error, { message: 'stateful regex (/g or /y) is not supported' })
    );
  });

  it('accepts non-stateful regexes', () => {
    expect(validate(re(/a/), 'a')).to.match([true]);
    expect(validate(re(/a/i), 'A')).to.match([true]);
    expect(validate(re(/a/), 'b')).to.match([
      false,
      [{ path: [], code: 'regex', message: 'expected /a/, got String b' }],
    ]);
    expect(validate(re(/a/i), 'b')).to.match([
      false,
      [{ path: [], code: 'regex', message: 'expected /a/i, got String b' }],
    ]);
  });

  it('accepts a cross-realm RegExp', () => {
    const foreignRegExp = runInNewContext('/^test/') as RegExp;

    expect(validate(re(foreignRegExp), 'test')).to.match([true]);
    expect(validate(re(foreignRegExp), 'not-test')).to.match([
      false,
      [{ path: [], code: 'regex', message: 'expected /^test/, got String not-test' }],
    ]);
  });

  it('rejects a stateful cross-realm RegExp at rule creation', () => {
    expect(() => re(runInNewContext('/a/g') as RegExp)).to.throw(
      instanceOf(Error, { message: 'stateful regex (/g or /y) is not supported' })
    );
  });
});
