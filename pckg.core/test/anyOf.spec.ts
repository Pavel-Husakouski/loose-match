import { anyOf, instanceOf } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('anyOf', () => {
  it('anyOf', () => {
    const pattern = anyOf({ id: '1' }, { name: '2' });

    expect(validate(pattern, { id: '1' })).to.match([true]);
    expect(validate(pattern, { name: '2' })).to.match([true]);
    expect(validate(pattern, { id: '1', name: '2' })).to.match([true]);
    expect(validate(pattern, { test: '3' })).to.match([false, [{ path: [], code: 'union', message: 'expected at least one of 2 rules, got 0 matches' }]]);
  });

  it('anyOf, empty', () => {
    expect(() => anyOf(...([] as any))).to.throw(
      instanceOf(Error, { message: 'anyOf requires at least two arguments' })
    );
  });
});
