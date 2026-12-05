import { describe, it } from 'mocha';
import { strict as assert } from 'node:assert';
import * as Fn from '../src/functions';
import * as Expr from '../src/expressions';
import type { ExpressionVisitor } from '../src/expressions';
import { toFunction } from '../src/expressions';
import { serialize } from '../src/types';
import { expect as expectType } from './@type-expect';

const ref = { a: 1 };
const isEven = (x: number) => x % 2 === 0;

// A single conformance sample. `ok` is the independent oracle: the verdict is
// written by hand from the rule's documented semantics, never read back from
// either backend. Each backend is asserted against `ok` separately so a bug
// shared by both implementations is still caught.
type Sample = { readonly v: any; readonly ok: boolean };

// One entry per rule. `makeExpr`/`makeFn` capture the rule's arguments; `samples`
// are the values validated against both backends. Cover at least one accept and
// one reject per rule.
const cases = [
  { name: 'literal', makeExpr: () => Expr.literal('x'), makeFn: () => Fn.literal('x'), samples: [{ v: 'x', ok: true }, { v: 'y', ok: false }, { v: 42, ok: false }] },
  { name: 'anything', makeExpr: () => Expr.anything(), makeFn: () => Fn.anything(), samples: [{ v: 'x', ok: true }, { v: 42, ok: true }, { v: null, ok: true }, { v: undefined, ok: true }] },
  { name: 'aBoolean', makeExpr: () => Expr.aBoolean(), makeFn: () => Fn.aBoolean(), samples: [{ v: true, ok: true }, { v: 1, ok: false }, { v: 'x', ok: false }] },
  { name: 'aBigInt', makeExpr: () => Expr.aBigInt(), makeFn: () => Fn.aBigInt(), samples: [{ v: 1n, ok: true }, { v: 1, ok: false }, { v: '1', ok: false }] },
  { name: 'aNumber', makeExpr: () => Expr.aNumber(), makeFn: () => Fn.aNumber(), samples: [{ v: 1, ok: true }, { v: '1', ok: false }, { v: true, ok: false }] },
  { name: 'aString', makeExpr: () => Expr.aString(), makeFn: () => Fn.aString(), samples: [{ v: 'x', ok: true }, { v: 42, ok: false }, { v: null, ok: false }] },
  { name: 'aDate', makeExpr: () => Expr.aDate(), makeFn: () => Fn.aDate(), samples: [{ v: new Date(), ok: true }, { v: 42, ok: false }, { v: 'x', ok: false }] },
  { name: 'nullable', makeExpr: () => Expr.nullable(Expr.aDate()), makeFn: () => Fn.nullable(Fn.aDate()), samples: [{ v: new Date(), ok: true }, { v: null, ok: true }, { v: 42, ok: false }] },
  { name: 'nullish', makeExpr: () => Expr.nullish(Expr.aBigInt()), makeFn: () => Fn.nullish(Fn.aBigInt()), samples: [{ v: 1n, ok: true }, { v: null, ok: true }, { v: undefined, ok: true }, { v: 1, ok: false }] },
  { name: 'optional', makeExpr: () => Expr.optional(Expr.aBoolean()), makeFn: () => Fn.optional(Fn.aBoolean()), samples: [{ v: true, ok: true }, { v: undefined, ok: true }, { v: 1, ok: false }] },
  { name: 'oneOf', makeExpr: () => Expr.oneOf('9', Expr.aNumber()), makeFn: () => Fn.oneOf('9', Fn.aNumber()), samples: [{ v: '9', ok: true }, { v: 8, ok: true }, { v: true, ok: false }] },
  { name: 'allOf', makeExpr: () => Expr.allOf({ id: '5' }, { age: 8 }), makeFn: () => Fn.allOf({ id: '5' }, { age: 8 }), samples: [{ v: { id: '5', age: 8 }, ok: true }, { v: { id: 'x', age: 8 }, ok: false }] },
  { name: 'anyOf', makeExpr: () => Expr.anyOf(Expr.aString(), Expr.aNumber()), makeFn: () => Fn.anyOf(Fn.aString(), Fn.aNumber()), samples: [{ v: 'x', ok: true }, { v: 8, ok: true }, { v: true, ok: false }] },
  { name: 'objectShape', makeExpr: () => Expr.objectShape({ id: Expr.aString() }), makeFn: () => Fn.objectShape({ id: Fn.aString() }), samples: [{ v: { id: 'x' }, ok: true }, { v: { id: 42 }, ok: false }, { v: 42, ok: false }] },
  { name: 'objectLike', makeExpr: () => Expr.objectLike({ length: Expr.aNumber() }), makeFn: () => Fn.objectLike({ length: Fn.aNumber() }), samples: [{ v: { length: 5 }, ok: true }, { v: [1, 2], ok: true }, { v: null, ok: false }] },
  { name: 're', makeExpr: () => Expr.re(/^hell/), makeFn: () => Fn.re(/^hell/), samples: [{ v: 'hello', ok: true }, { v: 'nope', ok: false }, { v: 42, ok: false }] },
  { name: 'strictEqual', makeExpr: () => Expr.strictEqual(ref), makeFn: () => Fn.strictEqual(ref), samples: [{ v: ref, ok: true }, { v: { a: 1 }, ok: false }, { v: 42, ok: false }] },
  { name: 'instanceOf', makeExpr: () => Expr.instanceOf(TypeError), makeFn: () => Fn.instanceOf(TypeError), samples: [{ v: new TypeError('x'), ok: true }, { v: new RangeError('x'), ok: false }, { v: {}, ok: false }] },
  { name: 'isPrototypedBy', makeExpr: () => Expr.isPrototypedBy(Error), makeFn: () => Fn.isPrototypedBy(Error), samples: [{ v: new TypeError('x'), ok: true }, { v: {}, ok: false }, { v: null, ok: false }] },
  { name: 'predicate', makeExpr: () => Expr.predicate(isEven), makeFn: () => Fn.predicate(isEven), samples: [{ v: 4, ok: true }, { v: 5, ok: false }, { v: 'x', ok: false }] },
  { name: 'tuple', makeExpr: () => Expr.tuple([Expr.aBoolean(), Expr.aNumber()]), makeFn: () => Fn.tuple([Fn.aBoolean(), Fn.aNumber()]), samples: [{ v: [true, 42], ok: true }, { v: [42, true], ok: false }, { v: [true], ok: false }] },
  { name: 'array', makeExpr: () => Expr.array([Expr.aString(), Expr.aString()]), makeFn: () => Fn.array([Fn.aString(), Fn.aString()]), samples: [{ v: ['a', 'b'], ok: true }, { v: ['a'], ok: false }, { v: ['a', 1], ok: false }] },
  { name: 'arrayOf', makeExpr: () => Expr.arrayOf(Expr.literal(7)), makeFn: () => Fn.arrayOf(Fn.literal(7)), samples: [{ v: [7, 7], ok: true }, { v: [7, 8], ok: false }, { v: 'x', ok: false }] },
] as const;

type RuleName = (typeof cases)[number]['name'];

describe('conformance: both backends match the independent oracle', () => {
  for (const c of cases) {
    it(`${c.name}`, () => {
      const exprRule = toFunction(c.makeExpr());
      const fnRule = c.makeFn();
      const samples: readonly Sample[] = c.samples;

      for (const [index, { v, ok }] of samples.entries()) {
        const exprResult = exprRule(v);
        const fnResult = fnRule(v);
        const where = `${c.name} sample #${index} (${JSON.stringify(serialize(v))})`;

        // Primary assertion: each API must independently agree with the
        // hand-written oracle, not merely with the other API.
        assert.equal(
          exprResult[0],
          ok,
          `${where}: expression backend returned ${JSON.stringify(serialize(exprResult))}, expected ok=${ok}`
        );
        assert.equal(
          fnResult[0],
          ok,
          `${where}: function backend returned ${JSON.stringify(serialize(fnResult))}, expected ok=${ok}`
        );

        // Secondary assertion (translation drift): the full ValidationResult
        // trees must be strictly identical. This compares issue shape, path,
        // code, message and payload exactly, unlike a schema match.
        assert.deepStrictEqual(
          serialize(exprResult),
          serialize(fnResult),
          `${where}: expression and function backends disagree`
        );
      }
    });
  }
});

describe('drift guard: rule factories and ExpressionVisitor cover the same set', () => {
  // The visitor's method names must equal the canonical rule set exactly.
  expectType<keyof ExpressionVisitor<any>>().isOfType<RuleName>().equals<true>();

  // Every rule name must have a factory in BOTH the expression and function modules.
  type ExprCovered = RuleName extends keyof typeof Expr ? true : never;
  type FnCovered = RuleName extends keyof typeof Fn ? true : never;
  expectType<ExprCovered>().isOfType<true>().equals<true>();
  expectType<FnCovered>().isOfType<true>().equals<true>();

  // ...and, in reverse, every public factory must have a rule name. Non-rule
  // exports (infrastructure helpers) are excluded explicitly; anything new
  // must be added to a `cases` entry instead of these lists.
  type ExprHelpers = '__infer' | '__isExpression' | '__toExpression' | 'toFunction' | 'toString' | 'expectedOf' | 'diffOf';
  type FnHelpers = '__toFunction';
  type ExprCoveredReverse = Exclude<keyof typeof Expr, ExprHelpers> extends RuleName ? true : never;
  type FnCoveredReverse = Exclude<keyof typeof Fn, FnHelpers> extends RuleName ? true : never;
  expectType<ExprCoveredReverse>().isOfType<true>().equals<true>();
  expectType<FnCoveredReverse>().isOfType<true>().equals<true>();
});
