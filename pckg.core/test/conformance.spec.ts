import { describe, it } from 'mocha';
import * as Fn from '../src/functions';
import * as Expr from '../src/expressions';
import type { ExpressionVisitor } from '../src/expressions';
import { toFunction } from '../src/expressions';
import { expect } from './@expect';
import { expect as expectType } from './@type-expect';

const ref = { a: 1 };
const isEven = (x: number) => x % 2 === 0;

// One entry per rule. `makeExpr`/`makeFn` capture the rule's arguments; `samples` are
// the values validated against both. Cover at least one accept and one reject per rule.
const cases = [
  { name: 'literal', makeExpr: () => Expr.literal('x'), makeFn: () => Fn.literal('x'), samples: ['x', 'y', 42] },
  { name: 'anything', makeExpr: () => Expr.anything(), makeFn: () => Fn.anything(), samples: ['x', 42, null, undefined] },
  { name: 'aBoolean', makeExpr: () => Expr.aBoolean(), makeFn: () => Fn.aBoolean(), samples: [true, 1, 'x'] },
  { name: 'aBigInt', makeExpr: () => Expr.aBigInt(), makeFn: () => Fn.aBigInt(), samples: [1n, 1, '1'] },
  { name: 'aNumber', makeExpr: () => Expr.aNumber(), makeFn: () => Fn.aNumber(), samples: [1, '1', true] },
  { name: 'aString', makeExpr: () => Expr.aString(), makeFn: () => Fn.aString(), samples: ['x', 42, null] },
  { name: 'aDate', makeExpr: () => Expr.aDate(), makeFn: () => Fn.aDate(), samples: [new Date(), 42, 'x'] },
  { name: 'nullable', makeExpr: () => Expr.nullable(Expr.aDate()), makeFn: () => Fn.nullable(Fn.aDate()), samples: [new Date(), null, 42] },
  { name: 'nullish', makeExpr: () => Expr.nullish(Expr.aBigInt()), makeFn: () => Fn.nullish(Fn.aBigInt()), samples: [1n, null, undefined, 1] },
  { name: 'optional', makeExpr: () => Expr.optional(Expr.aBoolean()), makeFn: () => Fn.optional(Fn.aBoolean()), samples: [true, undefined, 1] },
  { name: 'oneOf', makeExpr: () => Expr.oneOf('9', Expr.aNumber()), makeFn: () => Fn.oneOf('9', Fn.aNumber()), samples: ['9', 8, true] },
  { name: 'allOf', makeExpr: () => Expr.allOf({ id: '5' }, { age: 8 }), makeFn: () => Fn.allOf({ id: '5' }, { age: 8 }), samples: [{ id: '5', age: 8 }, { id: 'x', age: 8 }] },
  { name: 'anyOf', makeExpr: () => Expr.anyOf(Expr.aString(), Expr.aNumber()), makeFn: () => Fn.anyOf(Fn.aString(), Fn.aNumber()), samples: ['x', 8, true] },
  { name: 'objectShape', makeExpr: () => Expr.objectShape({ id: Expr.aString() }), makeFn: () => Fn.objectShape({ id: Fn.aString() }), samples: [{ id: 'x' }, { id: 42 }, 42] },
  { name: 'objectLike', makeExpr: () => Expr.objectLike({ length: Expr.aNumber() }), makeFn: () => Fn.objectLike({ length: Fn.aNumber() }), samples: [{ length: 5 }, [1, 2], null] },
  { name: 're', makeExpr: () => Expr.re(/^hell/), makeFn: () => Fn.re(/^hell/), samples: ['hello', 'nope', 42] },
  { name: 'strictEqual', makeExpr: () => Expr.strictEqual(ref), makeFn: () => Fn.strictEqual(ref), samples: [ref, { a: 1 }, 42] },
  { name: 'instanceOf', makeExpr: () => Expr.instanceOf(TypeError), makeFn: () => Fn.instanceOf(TypeError), samples: [new TypeError('x'), new RangeError('x'), {}] },
  { name: 'isPrototypedBy', makeExpr: () => Expr.isPrototypedBy(Error), makeFn: () => Fn.isPrototypedBy(Error), samples: [new TypeError('x'), {}, null] },
  { name: 'predicate', makeExpr: () => Expr.predicate(isEven), makeFn: () => Fn.predicate(isEven), samples: [4, 5, 'x'] },
  { name: 'tuple', makeExpr: () => Expr.tuple([Expr.aBoolean(), Expr.aNumber()]), makeFn: () => Fn.tuple([Fn.aBoolean(), Fn.aNumber()]), samples: [[true, 42], [42, true], [true]] },
  { name: 'array', makeExpr: () => Expr.array([Expr.aString(), Expr.aString()]), makeFn: () => Fn.array([Fn.aString(), Fn.aString()]), samples: [['a', 'b'], ['a'], ['a', 1]] },
  { name: 'arrayOf', makeExpr: () => Expr.arrayOf(Expr.literal(7)), makeFn: () => Fn.arrayOf(Fn.literal(7)), samples: [[7, 7], [7, 8], 'x'] },
] as const;

type RuleName = (typeof cases)[number]['name'];

describe('conformance: toFunction(expr) === Fn.*', () => {
  for (const c of cases) {
    it(`${c.name}`, () => {
      const exprRule = toFunction(c.makeExpr());
      const fnRule = c.makeFn();
      for (const value of c.samples) {
        expect(exprRule(value)).to.match(fnRule(value));
      }
    });
  }
});

describe('drift guard: ExpressionVisitor covers every rule factory', () => {
  // The visitor's method names must equal the canonical rule set exactly.
  expectType<keyof ExpressionVisitor<any>>().isOfType<RuleName>().equals<true>();

  // Every rule name must have a factory in BOTH the expression and function modules.
  type ExprCovered = RuleName extends keyof typeof Expr ? true : never;
  type FnCovered = RuleName extends keyof typeof Fn ? true : never;
  expectType<ExprCovered>().isOfType<true>().equals<true>();
  expectType<FnCovered>().isOfType<true>().equals<true>();
});
