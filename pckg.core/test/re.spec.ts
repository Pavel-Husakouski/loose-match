import { re, validate } from '../src';
import { expect } from './@expect';

describe('re', () => {
  it('re', () => {
    expect(validate(re(/^test/), 'test')).to.match([true]);
    expect(validate(re(/^test/), 'not-test')).to.match([false, [{ path: [], code: 'invalid', message: 'expected /^test/, got String not-test' }]]);
    expect(validate(re(/^test/), 123)).to.match([false, [{ path: [], code: 'invalid', message: 'expected string, got [object Number]' }]]);
  });
});
