import { strictEqual } from '../src/functions';
import { validate } from '../src';
import { expect } from './@expect';

describe('strictEqual', () => {
  it('strictEqual', () => {
    const target = {};
    const pattern = strictEqual(target);

    expect(validate(pattern, target)).to.match([true]);
    expect(validate(pattern, [])).to.match([false, [{ path: [], code: 'ref', message: 'expected strict equals [object Object], got [object Array]' }]]);
    expect(validate(pattern, {})).to.match([false, [{ path: [], code: 'ref', message: 'expected strict equals [object Object], got [object Object]' }]]);
  });

  it('strictEqual with null and undefined', () => {
    expect(validate(strictEqual(null), null)).to.match([true]);
    expect(validate(strictEqual(null), undefined)).to.match([false, [{ path: [], code: 'ref', message: 'expected strict equals null, got undefined' }]]);
    expect(validate(strictEqual(null), 'test')).to.match([false, [{ path: [], code: 'ref', message: 'expected strict equals null, got String test' }]]);
  });

  it('strictEqual with invalid date', () => {
    expect(validate(strictEqual(new Date(NaN)), 'x')).to.match([
      false,
      [{ path: [], code: 'ref', message: 'expected strict equals Date Invalid Date, got String x' }],
    ]);
  });

  it('strictEqual with primitive values', () => {
    expect(validate(strictEqual(5), 5)).to.match([true]);
    expect(validate(strictEqual(5), '5')).to.match([false, [{ path: [], code: 'ref', message: 'expected strict equals Number 5, got String 5' }]]);
  });

  it('strictEqual matches NaN, does not distinguish signed zero', () => {
    // NaN equals NaN, unlike ===
    expect(validate(strictEqual(NaN), NaN)).to.match([true]);

    // signed zero is not supported: 0 and -0 are equal
    expect(validate(strictEqual(0), -0)).to.match([true]);
    expect(validate(strictEqual(-0), 0)).to.match([true]);
  });
});
