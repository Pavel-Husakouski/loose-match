import { describe, it } from 'mocha';
import { strict as assert } from 'node:assert';
import { aString, literal } from '../src/functions';
import { validate } from '../src';

describe('hostile values', () => {
  const hostile = {
    get [Symbol.toStringTag](): string {
      throw new Error('hostile Symbol.toStringTag getter ran');
    },
  };

  it('aString does not propagate a throwing Symbol.toStringTag getter', () => {
    let result: ReturnType<typeof validate> | undefined;
    assert.doesNotThrow(() => {
      result = validate(aString(), hostile);
    });
    assert.equal(result![0], false);
  });

  it('literal does not propagate a throwing Symbol.toStringTag getter', () => {
    let result: ReturnType<typeof validate> | undefined;
    assert.doesNotThrow(() => {
      result = validate(literal('x'), hostile);
    });
    assert.equal(result![0], false);
  });

  it('literal does not propagate a throwing Proxy get trap', () => {
    const hostileProxy = new Proxy(
      {},
      {
        get(): never {
          throw new Error('hostile Proxy get trap ran');
        },
      }
    );

    let result: ReturnType<typeof validate> | undefined;
    assert.doesNotThrow(() => {
      result = validate(literal('x'), hostileProxy);
    });
    assert.equal(result![0], false);
  });

  it('aString does not propagate a revoked Proxy', () => {
    const { proxy, revoke } = Proxy.revocable({}, {});
    revoke();

    let result: ReturnType<typeof validate> | undefined;
    assert.doesNotThrow(() => {
      result = validate(aString(), proxy);
    });
    assert.equal(result![0], false);
  });
});
