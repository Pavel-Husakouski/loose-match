import { __toFunction, instanceOf } from '../src/functions';
import { AssertionError, match, SchemaRule } from '../src';

const fnAssertionException = ({ message, actual, schema }: any) => new AssertionError(message, actual, schema);

export function expect(actual: unknown) {
  return {
    to: {
      match(rule: SchemaRule<any>) {
        match(actual).with(rule, fnAssertionException);
      },
      be: {
        true() {
          match(actual).with([true], fnAssertionException);
        },
      },
      throw(expected?: SchemaRule<any>) {
        if (typeof actual !== 'function') {
          throw new AssertionError(`Expected a function to assert throw, got ${typeof actual}`, {}, {});
        }

        const schema = __toFunction(expected || instanceOf(Error));

        try {
          actual();
        } catch (err: any) {
          match(err).with(schema, fnAssertionException);

          return;
        }

        throw new AssertionError(`Expected function to throw, but it did not`, {}, {});
      },
    },
  };
}
