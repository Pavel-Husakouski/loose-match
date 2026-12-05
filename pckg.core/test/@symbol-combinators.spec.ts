import { describe } from 'mocha';
import { expect } from './@type-expect';
import { allOf, anyOf, Infer, literal, oneOf } from '../src/expressions';
import type { Narrow, NarrowEach } from '../src/types';

/**
 * A29 — symbol literal schemas accepted by union combinators.
 *
 * `literal(sym)` already inferred `typeof sym`; the combinators rejected symbols
 * because their auxiliary constraint `C extends AtLeastTwoItems<SchemaInput>` was
 * built from a `Narrowable` that omitted `symbol`. With `symbol` added, symbols
 * narrow like the other primitives and `Infer` recovers the exact symbol types
 * instead of collapsing to `{}`.
 */

const sym1 = Symbol('one');
const sym2 = Symbol('two');

describe('A29: symbol literals are usable union schemas', () => {
  const anyOfSymbols = anyOf(sym1, sym2);

  expect<Infer<typeof anyOfSymbols>>().isOfType<typeof sym1 | typeof sym2>().equals<true>();
  expect<Infer<typeof anyOfSymbols>>().isOfType<{}>().equals<false>();
  expect<Infer<typeof anyOfSymbols>>().isOfType<never>().equals<false>();

  const oneOfSymbols = oneOf(sym1, sym2);

  expect<Infer<typeof oneOfSymbols>>().isOfType<typeof sym1 | typeof sym2>().equals<true>();
  expect<Infer<typeof oneOfSymbols>>().isOfType<{}>().equals<false>();
  expect<Infer<typeof oneOfSymbols>>().isOfType<never>().equals<false>();

  const allOfSymbols = allOf(sym1, sym2);

  // Two distinct symbol identities cannot match the same value.
  expect<Infer<typeof allOfSymbols>>().isOfType<never>().equals<true>();
});

describe('A29: symbols narrow without widening to {}', () => {
  const literalSymbol = literal(sym1);

  expect<Infer<typeof literalSymbol>>().isOfType<typeof sym1>().equals<true>();
  expect<Narrow<typeof sym1>>().isOfType<typeof sym1>().equals<true>();
  expect<Narrow<typeof sym1>>().isOfType<{}>().equals<false>();
  expect<NarrowEach<[typeof sym1, typeof sym2]>>()
    .isOfType<[typeof sym1, typeof sym2]>()
    .equals<true>();
  expect<NarrowEach<[typeof sym1, typeof sym2]>>()
    .isOfType<[{} | typeof sym1, {} | typeof sym2]>()
    .equals<false>();
});
