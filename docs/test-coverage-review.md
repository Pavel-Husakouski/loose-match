# Test-coverage review

Date: 2026-12-03
Scope: `pckg.core` source + tests, and the three consumer packages (`pckg.test.loose`, `pckg.test.strict`, `pckg.test.esm`).

Reviewed across ten vectors: typing, functionality, coercion, error-handling, composition,
serialize/diff, issue-shape, match/validate, package/build, robustness.

The core suite is green (273 passing / 10 pending), but that green run masks both real defects
and a large untested surface. Findings below are deduplicated across vectors; each entry notes
which vectors independently surfaced it.

Status markers on each heading: `[x] fixed`, `[x] ignored`, or `[ ] open` (state as of 2026-12-04).

## A. Confirmed defects (bugs hidden by missing coverage)

### High

- [x] fixed A1 — Invalid `Date` crashes the failure path.
`__stringify` → `__typeRender['[object Date]']` calls `toISOString()` unguarded
(`types.ts:282`); `serialize` guards it (`types.ts:250`) but `__stringify` does not.
Any mismatch whose expected/actual is `new Date(NaN)` throws `RangeError: Invalid time value`
instead of `[false, issues]`. Affects `literal`, `strictEqual`, `predicate` (default message),
`objectShape` type-error. *flags: functionality, coercion, error-handling, robustness.*

- [x] fixed A2 — Null-prototype / `constructor`-less values crash `instanceOf`/`isPrototypedBy`.
`Object(value).constructor.name` (`combinators.ts:361,397`) throws `TypeError` on
`Object.create(null)` or `{constructor: undefined}`. *flags: functionality, coercion, error-handling, robustness.*

- [x] fixed A3 — `instanceOf(ctor, extraRule)` produces broken diffs/expected.
`ExpectedRenderer.instanceOf` emits an opaque string and interpolates entries
(`expressions.ts:925-937`); `serialize` collapses Error to `"Name: message"` (`types.ts:249-253`)
so `walkExpected`/`at` return `undefined`. `match(...).with(instanceOf(T,{message:re(...)}))`
prints `expected: undefined / actual: undefined`. *flags: composition, serialize/diff.*

- [x] fixed A4 — `re()` is stateful for `/g` and `/y`.
`rule.test(value)` (`literals.ts:97`) mutates `lastIndex` and never resets it, so the same rule
alternates true/false and fails on the 2nd of two properties/elements. Affects both APIs.
*flags: functionality, coercion.*

- [x] fixed A5 — Nested `unionErrors[].path` is not prefixed.
`__props`/`__elements`/`arrayOf` prefix only the top-level issue path
(`combinators.ts:71,106,171`); branch issue paths stay relative.
`objectShape({x: oneOf(...)})` → top `path:['x']` but `unionErrors[*][0].path:[]`.
*flags: issue-shape, composition.*

- [x] fixed A6 — Mixed raw schema (ExpressionRule + FunctionRule) misroutes.
`ruleOf`'s catch fallback (`match.ts:12-22`) hands the raw tree to `__toFunction`, which treats
an ExpressionRule as `[object Object]` and validates its `.type`/`.args`.
`validate({a:E.aString(), b:F.aNumber()}, {a:'x',b:1})` → `[false]`. *flags: match/validate, composition.*

- [x] ignored A7 — Cyclic/deep schemas stack-overflow.
No cycle/depth guard in `__toExpression`, `__props`, `serialize`, `expectedOf`, `diffOf`.
Self-referencing schema or ~10k-deep nesting throws `RangeError`. `match`'s failure path survives
(catch); `validate`/`expectedOf`/`diffOf`/`serialize` do not. *flag: robustness.*

- [x] fixed A8 — Non-constructable ctor accepted by `instanceOf`/`isPrototypedBy`.
Only `__typeOf(ctor)==='[object Function]'` is checked (`combinators.ts:388,345`); an arrow
function passes, then `instance instanceof ctor` throws raw `TypeError`. *flag: error-handling.*

- [x] fixed A9 — `__props` breaks on `hasOwnProperty` shadowing / null-proto schema.
`schemaRule.hasOwnProperty(...)` (`combinators.ts:63`) instead of
`Object.prototype.hasOwnProperty.call`. `Fn.objectShape({hasOwnProperty:1})` throws; via
`validate` the key becomes the guard and is invoked with a property name. *flags: robustness, coercion.*

- [x] fixed A10 — `unwrapWrappers` misreads a real `nullable`/`optional`/`nullish` property.
Any single-key expected descriptor with that key (`expressions.ts:1008`) is stripped →
`- expected: undefined` and a spurious `?`. *flag: serialize/diff.*

- [x] fixed A11 — `toString`/`strictEqual` use `JSON.stringify` (`expressions.ts:677-679,757-759`) —
throws on bigint; corrupts NaN/Infinity→null, Symbol/undefined→undefined, RegExp→`{}`, -0→0,
circular→throw. All are valid `LiteralTypes`. *flag: serialize/diff.*

- [x] fixed A12 — `serialize` with an own `__proto__` key pollutes the result's prototype.
`obj[key]=serialize(...)` (`types.ts:264-266`) drops the key and sets an attacker-controlled
prototype on the returned tree. *flag: robustness.*

- [x] ignored A13 — Type-level: `strictFunctionTypes` unsoundness codified.
Function backend infers `Infer<{id:(v:string)=>boolean}>` = `{id:string}`
(`function-types.ts:26-36`), expression backend `{id:never}`; the loose suite asserts the unsound
`{id:string}`. *flags: typing, package/build.*

- [x] fixed A14 — Type-level: `Infer<Error>` = `never`, Error-valued schemas rejected.
With `lib:es2022` (`Error.cause`), `objectShape({err:new Error()})` infers `ExpressionRule<never>`
and `nullable(new Error())` is a compile error; with consumers' `lib:es6` it compiles
structurally. Lib-version dependent. *flag: typing.*

- [x] fixed A15 — `lib/` is stale and never rebuilt before tests.
`lib` is gitignored; all test scripts use `--noEmit`; consumers type-check against `lib/*.d.ts`
which still emits `Function` where source has `AnyFunction` (`types.d.ts:53-60` vs `types.ts:63`).
A clean checkout can't run core's type-check (`@infer-nested-array.repro.ts` imports `lib/expressions`).
*flags: typing, package/build.*

### Medium

- [x] fixed A16 — `diffOf` path format inserts a dot before every bracket — `formatPath` always joins
with `.` (`expressions.ts:1077-1083`), yielding `[0].[2]`, `list.[1]`. *flags: serialize/diff, composition.*

- [x] fixed A17 — `expectedOf(arrayOf(x,{length}))` drops the length option (`expressions.ts:989-993`).
*flags: serialize/diff, composition.*

- [x] fixed A18 — Boxed primitives accepted inconsistently — `aString`/`aNumber`/`aBoolean`/`aBigInt`
match `new String`/`new Number`/… (via `__typeOf`), while `literal` rejects them (message
`expected String x, got String x`), and boxed values as schemas hit `'hell knows'`.
No-coercion contract unenforced for wrappers. *flag: coercion.*

- [x] fixed A19 — Cross-realm inconsistency — `literal`/`serialize` use realm-sensitive `instanceof`, type
dispatch uses realm-safe `__typeOf`; function `re()` guards with `instanceof RegExp`
(`literals.ts:90`) vs expression `re()` `__typeOf` (`expressions.ts:337`). Cross-realm
Date/RegExp/Error serialize to `{}`. *flags: coercion, error-handling.*

- [x] fixed A20 — `match().with(fn)` falsy/non-Error return semantics —
`throw exception || new AssertionError(...)` (`match.ts:53`): fn can't return falsy to suppress,
a truthy non-Error is thrown raw, fn throwing propagates raw. Only "fn returns AssertionError" is
tested. *flags: error-handling, match/validate.*

- [x] fixed A21 — `validate(() => undefined)` / `(() => true)` return non-`ValidationResult`
(undefined/true), violating the contract; malformed rules crash `match` via destructuring.
*flag: robustness.*

- [x] fixed A22 — Function-API `__assert` guards untested — only expression-side guards and
`allOf`/`oneOf`/`anyOf` zero-args are tested; `objectShape(null)`, `objectLike(undefined)`,
`nullish(null)`, `optional(undefined)`, `nullable(null)`, `re(42)`, `instanceOf(42)`,
`isPrototypedBy(42)`, `predicate(42)`, and exactly-one-arg boundaries are unasserted.
*flags: error-handling, functionality.*

- [x] fixed A23 — Conformance is equivalence, not an oracle — `conformance.spec.ts` compares `expr` vs `fn`
(both delegate 1:1, so shared bugs pass); drift guard checks `cases ⊆ exports` not the reverse;
`.to.match` is loose (extra keys ignored). *flags: functionality, composition.*

- [x] ignored A24 — loose/strict are near-duplicates — byte-identical except `@declaration.spec.ts:665`
(`{id:string}` vs `{id:never}`); strict adds no other strict flags. *flags: package/build, typing.*

- [x] ignored A25 — ESM package never type-checks — `pckg.test.esm` is JS-only, no `.d.ts` assertion, no
`nodeNext`/`exports` resolution check (all consumers use legacy `moduleResolution:node`).
*flag: package/build.*

- [x] fixed A26 — `stripInternal` unguarded / runtime↔type mismatch — `__assert`/`__invalid` stripped from
`.d.ts` but still runtime exports via `export *`; `NarrowRaw`'s "must survive stripInternal" has
no guard. *flag: package/build.*

- [ ] open A27 — Type-level: `ItemsOf`/`InferIntersection` degrade on readonly —
`ItemsOf<readonly [1,2]>` = `never`, `InferIntersection<readonly [...]>` = `unknown`
(mutable-tuple constraint). *flag: typing.*

- [ ] open A28 — Type-level: `array()`/`tuple()` reject pre-declared readonly schema tuples — inline
`as const` works, `const s=[aNumber(),aString()] as const; array(s)` is a compile error.
*flag: typing.*

- [ ] open A29 — Type-level: symbol literal schemas rejected by union combinators — `SchemaInput` excludes
`symbol` (`types.ts:93`), so `anyOf(sym1,sym2)` fails, though `literal(sym)`/`__isLiteral` support
symbols. *flag: typing.*

### Low (notable)

- [x] fixed A30 — `aDate()` accepts Invalid Date (checks `[object Date]` only) — root enabler of A1;
semantics pinned: Invalid Date supported in value (`aDate`) and schema (`literal`). *flag: functionality.*

- [ ] open A31 — `strictEqual(NaN)` never matches (=== semantics) and `strictEqual(0)` vs `-0` matches —
asymmetric with `literal(NaN)` (which matches). *flag: coercion.*

- [ ] open A32 — `formatIssues` path syntax differs from `diffOf` — `[id] [0]` vs `id[0]`.
*flags: issue-shape, error-handling.*

- [x] fixed A33 — `serialize` silent data loss — sparse holes→`'undefined'` and symbol keys fixed; `-0`
collapse in diff `render` left as known issue. *flags: serialize/diff, robustness.*

- [x] fixed A34 — Hostile getters/Proxies propagate raw throws before any user predicate (throwing
`Symbol.toStringTag`, Proxy `get`/`getPrototypeOf`, revoked Proxy). *flag: robustness.*

- [ ] open A35 — Dead test files — `@infer-nested-array.repro.ts` doesn't match `*.spec.ts` (never runs)
and tests stale `lib/`; `life-examples.spec.ts` is entirely `xdescribe` (skipped) and would cover
A1/A5/A17/A16 if enabled. *flags: typing, composition.*

## B. Coverage gaps without confirmed bugs

Grouped, one line each (behavior currently correct but unasserted):

- **Typing:** `Narrow`/`NarrowRaw`/`NarrowEach`/`NarrowProps`/`SchemaInput`/`AtLeastTwoItems` have
  zero direct assertions; `LiteralRule` has one case (no union distribution /
  `FunctionRule`/array/`ExpressionRule` poisoning); `__infer` phantom optionality unasserted;
  `validate`/`match` don't link `unknown` value to `Infer` (advisory-only).
- **Functionality:** `anything()` no direct oracle; `literal` bigint/NaN/direct-Symbol untested;
  `aString({length:0})`/`arrayOf({length:0})`; `arrayOf` length-before-element precedence;
  `instanceOf` with null/undefined actual.
- **Match/validate:** `match().with` success return `undefined` unasserted;
  `AssertionError instanceof Error`/`name`/fallback `.actual` unasserted; `validate` with raw
  array / raw non-null literal / raw object untested; public `validate(new Map(),…)` →
  `'hell knows'` untested.
- **Issue-shape:** unionErrors branch count/order >2, multi-issue branches, absence of
  `expected`/`actual`/`unionErrors` (negative shape); `re` non-string `actual`;
  `optional`/`nullish` nested paths; `isPrototypedBy` expected/actual; numeric-string object key
  vs array index path kind.
- **Serialize/diff:** mutual/array/shared circular variants; description-less symbol; Error
  own-props; `at()` on primitive; multi-issue same-path/dedup; empty-string/newline rendering.
- **Composition:** nested members (`arrayOf(re|instanceOf|oneOf)`, `tuple`-of-union);
  `allOf` first-failure-only; `anyOf` short-circuit / `oneOf` full-scan side effects; wrapper
  chains `nullable(optional(x))`.
- **Package/build:** no `npm pack`/attw tarball check; `tsx` as runtime dep; root missing
  `test:esm`; phantom `@types/node`; consumer `lib:es6` vs core `es2022`.
- **Robustness:** frozen/sealed inputs; huge sparse array (DoS bound); broken-constructor Error
  schema.

## Bottom line

The highest-leverage fixes are **A1–A5** (five independently-confirmed runtime bugs reachable
through ordinary public input) plus **A15** (the entire consumer type-check matrix is currently
validating a stale build). Most other items are missing regression nets rather than active
failures.
