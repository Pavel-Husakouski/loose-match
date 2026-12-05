import { describe } from 'mocha';
import { expect } from './@type-expect';
import type { __infer, ExpressionRule, Infer } from '@beeff/loose-match';
import type { Narrow, NarrowRaw } from '@beeff/loose-match';

// The type-only imports above are themselves the guard: if `stripInternal`
// ever strips `__infer` or `NarrowRaw`, these imports fail with TS2305
// before any assertion below is reached.
type InferBrand = typeof __infer; // unique symbol — must stay declared

describe('stripInternal survival guard', () => {
  it('public ExpressionRule keeps the __infer brand', () => {
    expect<Infer<ExpressionRule<string>>>().isOfType<string>().equals<true>();
    expect<InferBrand extends symbol ? true : false>().isOfType<true>().equals<true>();
  });

  it('public Narrow keeps depending on NarrowRaw', () => {
    expect<Narrow<{ a: 'b' }>>().isOfType<{ a: 'b' }>().equals<true>();
    expect<NarrowRaw<readonly [1, 2]>>().isOfType<readonly [1, 2]>().equals<true>();
  });
});
