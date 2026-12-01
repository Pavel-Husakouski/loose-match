# Handoff: frontend/backend swap (run 3)

State snapshot for a fresh context. **Done this run:** expressions are the primary frontend (top-level),
functions are the backend (accessible only via the `functions.*` namespace). Approach was option **1 + 1a**
(invert the type systems; `match`/`validate` typed with expressions, function rules get a `never`/garbage
return type — runtime correct via `ruleOf`).

## Architecture (current)

- **Expressions = frontend** (`pckg.core/src/expressions.ts`): `ExpressionRule` AST, factories, and the
  **root type system** — `SchemaRule`/`Infer`/`ObjectRule`/`InferIntersection` here are the expression versions
  (`SchemaRule = LiteralRule | ExpressionRule | ObjectRule`), plus visitor backends `toFunction`/`toString`/
  `expectedOf`/`diffOf`. Exported top-level.
- **Functions = backend** (`pckg.core/src/function-types.ts` + `combinators.ts` + `literals.ts`):
  `FunctionRule` and the function type system (`SchemaRule`/`Infer`/`ObjectRule`/`InferIntersection`/`ArrayRule`)
  moved **out of `types.ts`** into `function-types.ts`. Factories stay in `combinators.ts`/`literals.ts`.
  Exposed only via `functions.*` (barrel `functions.ts` re-exports function-types + combinators + literals).
- **`types.ts` = shared primitives only**: `Issue`, `IssueCode`, `ValidationResult`, `Valid`/`Invalid`,
  `PredicateRule`, `LiteralTypes`, `LiteralRule`, `ItemsOf`, `AtLeastTwoItems`, `Narrow*`, `SchemaInput`,
  `serialize`, `formatIssues`, `__invalid`, runtime guards (`__isLiteral`/`__isArray`/`__isObject`/`__isError`
  — now rule-agnostic: `any[]` / `Record<string, any>` / `Error`). No rule type system here anymore.
- **`match.ts`** = entry points (`match`/`validate`/`AssertionError`), typed with the **expression**
  `SchemaRule`/`Infer` (imported from `expressions.js`). `ruleOf` routes expressions via `toFunction`, raw
  schemas via `__toExpression`, bare function rules via `__toFunction`.
- **`index.ts`**: `expressions` + `match` + `types` + `assert` top-level; `expressions` and `functions`
  namespaces. No `combinators`/`literals` star-export.

## Key insight (why this works without touching `strictFunctionTypes`)

The bare-predicate leak (`Infer<{ id: (v: string) => boolean }>` → `{ id: string }`) is caused by the
**structural** `FunctionRule<T> = (a: T) => ValidationResult<T>` sitting inside `SchemaRule` under
`strictFunctionTypes: false`. The expression `Infer` has no function member, so it is leak-free regardless of
the flag. Therefore: keep the root `SchemaRule`/`Infer` expression-only, and the leak stays confined to the
function backend (where `{ id: string }` is the pre-existing, documented behavior — see the loose vs strict
declaration-test divergence).

## Accepted tradeoffs (1a)

- `match`/`validate` are typed with the expression `Infer`/`SchemaRule`. A `FunctionRule` passed to
  `validate`/`match` type-checks (because `SchemaRule<any>` = `any`) but its inferred type is `never`;
  runtime behavior is correct via `ruleOf`.
- The function backend still has the pre-existing bare-predicate leak under `strictFunctionTypes: false`
  (function `Infer<{ id: barePredicate }>` = `{ id: string }` in loose, `{ id: never }` in strict).
- **1b is a purely additive follow-up**: add overloads to `validate`/`match.with` for `FunctionRule` to restore
  precise typing for function rules. The implementation signature is already permissive, so 1b is
  signature-only (no body change).

## Files touched

- `pckg.core/src/types.ts` — removed `FunctionRule`/`ObjectRule`/`ArrayRule`/`SchemaRule`/`Infer`/
  `InferIntersection`; made guards rule-agnostic.
- `pckg.core/src/function-types.ts` — **new**: function type system (moved from `types.ts`).
- `pckg.core/src/expressions.ts` — import `FunctionRule` from `function-types.js`.
- `pckg.core/src/combinators.ts` / `literals.ts` — import function types from `function-types.js`.
- `pckg.core/src/functions.ts` — barrel now re-exports `function-types.js`.
- `pckg.core/src/match.ts` — `Infer`/`SchemaRule` from `expressions.js`; cast in `ruleOf`.
- `pckg.core/src/index.ts` — flip: expressions top-level, no combinators/literals star-export.
- All `pckg.core/test/*.spec.ts` + `@expect.ts` — function builders/types → `../src/functions`.
- `pckg.test.loose`/`pckg.test.strict` `@declaration*.spec.ts` — function types → `@beeff/loose-match/lib/functions.js`.
- `pckg.test.esm/test/basic.spec.js` — builders → `@beeff/loose-match/lib/functions.js`.

## Verification

- `npm test` (all workspaces) green: core 273 passing / 10 pending; loose+strict type-check + 1 passing each;
  esm 2 passing.

## Left (optional follow-ups)

- Option 1b (typed overloads for `match`/`validate` on function rules).

## Housekeeping (done this run)

- `pckg.core/readme.md` — added an "API surface" note (top-level = expressions, `functions.*` = backend).
- `repro-collision.sh` — deleted (the TS2308 collision is resolved by the flip).
- `types.ts` — the global `Function` in `Narrow`/`NarrowRaw` renamed to a self-documenting `AnyFunction`
  (`(...args: any[]) => any`), which is the shared "leave callables untouched" guard, not the function backend.
