import { describe } from 'mocha';
import { match } from '@beeff/loose-match';
import { arrayOf, oneOf } from '@beeff/loose-match/lib/functions.js';

describe('basic', () => {
  it('basic test', () => {
    const object = [{ key: 'value' }, { key: 'other' }];

    match(object).with(arrayOf(oneOf({ key: 'value' }, { key: 'other' })));
  });
});
