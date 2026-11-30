# Investigate: loose-match value, and the three directions for expressions

Record of the exploration — what is valuable, whether to develop `expressions`, and which
direction (OpenAPI / precise errors / diffable errors) is worth it.

## What the library is

An asymmetric pattern-matching library for assertions/tests. `match(actual).with(schema)` throws on
mismatch; `validate(schema, value)` returns `[true] | [false, string]`. It is **not** a
validator/parser in zod's sense — it does not parse or produce a typed value.

## What's most valuable

1. **Type-level machinery** (`types.ts`: `Narrow`, `NarrowRaw`, `NarrowEach`, `NarrowProps`,
   `InferIntersection`) — literal inference without the `readonly` injection of `const T`. This is
   the most transferable asset, and documented exhaustively in `narrow.md`.
2. **`oneOf` "exactly one match" semantics** — rare; zod's union is "any of".
3. **Matcher DSL details**: `objectShape` vs `objectLike` (plain object vs any non-null object),
   `instanceOf(ctor, shape)`, `isPrototypedBy`, Error matching (ctor + own props),
   `strictEqual` (reference) vs `literal` (value), and the `key: undefined` "key must be absent" idiom.

## vs zod

Different plane, not a replacement. zod parses → typed value; this asserts → throws. The only
genuinely unique runtime semantics are `oneOf` (exactly-one), the `objectShape`/`objectLike` split,
Error matching, and reference `strictEqual`; everything else is assemblable from zod primitives
(`z.literal`, `z.instanceof`, `.and()`, `.refine()`). The real "beyond zod" is the literal-inference
quality (`Narrow`), which is a DX nicety, not a feature.

Reference competitor for "one schema → type + validator + schema": **TypeBox**
(`@sinclair/typebox`). loose-match's differentiator vs TypeBox is **asymmetry** (partial matching),
not schema generation.

## Expressions: current state (facts)

- 670-line duplicate of the whole public API as an AST (`ExpressionRule`).
- Only production consumer is `toFunction` → back to the same `FunctionRule`; zero runtime gain.
- `ExpressionRenderer` (`toString`) lives only in the test file (`expressions.spec.ts`), not exported;
  documented as lossy, "documentation, not a serialization format".
- `match`/`validate` accept `types.SchemaRule`, **not** `ExpressionRule` — two parallel APIs that
  can drift.
- `docs/expression.md` Phase 5 (conformance spec + drift guard) is unfinished (`[ ]` items).
- Committed `lib/` is stale: `src/index.ts` exports `expressions`, `lib/index.d.ts` does not, and
  `lib/expressions.js` is absent.
- `tsx` is listed in `dependencies` (dev tool). `throw new Error('hell knows')` in both converters.

## Three directions for expressions

1. **OpenAPI / schema generation** — valid; the visitor pattern is the right call for multi-backend.
   Gaps: no `SchemaRenderer` exists; the AST is not JSON-serializable (class instances + phantom
   `[__infer]`); value-bound rules (`instanceOf`/`isPrototypedBy`/`predicate`/`strictEqual`/
   `anything`) are not schema-representable; dual API drift. ~80% of rules map cleanly
   (`literal`→`enum`, `aString`→`string`, `re`→`pattern`, `arrayOf`→`items`, `tuple`→`prefixItems`,
   `allOf`/`oneOf`→`allOf`/`oneOf`, `optional`/`nullable`/`nullish`→`required`/`nullable`); the
   assertion-flavored semantics (key-absence, exactly-one, Error, predicate) fall outside. The DSL
   splits into a schema-representable subset + an assertion-only subset.
2. **Precise errors** — the error *model* (`ValidationResult`) is the value, not the AST. Current
   losses: `oneOf`/`anyOf`/`allOf` discard inner failure reasons; path is string concatenation
   (`[prop] [i]`); `expected` and `actual` are merged into one string; `match` throws a single
   message. All of this is fixable in the function API without touching expressions.
3. **Diffable errors** — the one direction that *requires* a walkable schema: you cannot materialize
   the "expected" side of a diff from compiled closures. `__toExpression` already normalizes raw
   schemas into a uniform AST; an `ExpectedRenderer` turns that into an expected-tree. This is the
   strongest argument for expressions.

## Conclusion

- Do not build expressions "for OpenAPI" or "for errors" alone — the value is **schema-as-data
  enabling multiple interpreters**.
- Expressions are justified **iff** they become canonical (single source of truth) and gain more
  than one consumer: a schema renderer + an expected renderer + a rich validator.
- Precise + diffable errors is the cheapest path that *forces* schema-as-data, so it is the right
  first consumer to justify expressions. See `plan.md`.
