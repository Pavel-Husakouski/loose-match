# Plan: precise and diffable errors

Replace the flat `ValidationResult = [true] | [false, string]` with structured, path-addressed
`Issue[]`, preserve inner failure reasons through combinators, and add a diff view
(`- expected` / `+ actual` per path). This forces expressions to be canonical (schema-as-data),
which is also the prerequisite for OpenAPI generation later.

## Architecture

- **Frontend** — `ExpressionRule` (the AST). The canonical, public-facing schema representation.
  It carries the schema including non-serializable values (`RegExp`, constructors, predicate
  functions, reference values) as-is, without copying or serializing them.
- **Backends** — visitors over the frontend, each deciding how to interpret non-serializable
  values for its own output domain:
  - `FunctionRenderer` (→ `FunctionRule`) — the validation backend; passes such values through by reference.
  - `ExpressionRenderer` (`toString`) — human-readable, lossy descriptors.
  - `ExpectedRenderer` (`expectedOf`) — the expected side of a diff.
  - `SchemaRenderer` (OpenAPI) — future backend.
- Non-serializability of a value is **not the frontend's problem**; handling it is each backend's
  responsibility.

## Non-negotiable prerequisites (from `investigate.md`)

- `ValidationResult` must carry structured issues with `path`, separated `expected`/`actual`,
  `code`, and per-branch `unionErrors`.
- Combinators must stop discarding inner reasons.
- Schema must be walkable (expressions canonical) to materialize the expected side of a diff.

## Design decisions

### D1 — Issue model

```ts
type IssueCode =
  | 'invalid' | 'type' | 'literal' | 'regex' | 'arity' | 'union' | 'predicate' | 'ref';

type Issue = {
  path: PropertyKey[];
  code: IssueCode;
  message: string;
  expected?: unknown;      // JSON-able descriptor where possible
  actual?: unknown;
  unionErrors?: Issue[][]; // oneOf/anyOf: one issue-list per branch
};

type ValidationResult<T = unknown> = [true] | [false, Issue[]];
```

- `expected` is materialized by `ExpectedRenderer` (D4); opaque matchers render a descriptor.
- `unionErrors` carries per-branch failures for `oneOf`/`anyOf`; for `oneOf` a "multiple matches"
  result carries the matched branches.

### D2 — path threading

Replace string concatenation (`[prop]`, `[i]`) with a path prefix threaded through combinators.
`__props` prepends the property key, `__elements`/`__arrayExact`/`__arrayOf` prepend the index.

### D3 — expressions are the frontend, functions are a backend

`ExpressionRule` is the frontend and the primary schema; `match`/`validate` accept it and route it
through the `FunctionRenderer` backend. `combinators.ts`/`literals.ts` stay as the function backend
runtime. `Fn.*` remains the function-backend namespace (decided in Task 8): it builds `FunctionRule`s
directly, while `expressions.*` builds `ExpressionRule`s and `toFunction` compiles the frontend to
the backend.

### D4 — expected materialization

`ExpectedRenderer: ExpressionVisitor<unknown>` maps each node to a serializable expected descriptor:

- `literal(v)` → `v`
- `aString()` → `'<string>'`; `re(/x/)` → `/x/`; `aString({length})` → `{ type: 'string', length }`
- `objectShape`/`objectLike` → `{ [key]: expected }`
- `arrayOf` → `[expected]`; `tuple`/`array` → `[expected, ...]`
- `oneOf`/`anyOf`/`allOf` → branch list / intersection descriptor
- opaque matchers → descriptor strings (D6)

### D5 — diff rendering

Issues are already path-addressed leaves, so no full tree-diff is needed. `diffOf(schema, actual, issues)`
materializes the expected side via `expectedOf(schema)` and the actual side via `serialize(actual)`, then
walks both by each issue's `path` and renders:

```
body.username
- expected: <string>
+ actual:   42
```

Partial by design: only paths the schema constrains are shown (matchers are asymmetric).

### D6 — non-serializable values are a backend concern

`predicate`/`instanceOf`/`isPrototypedBy`/`strictEqual`/`anything` carry non-serializable values
(functions, constructors, references). The frontend stores them as-is. Each backend interprets them:
the function backend passes them through by reference; the diff/string backends render a descriptor
(`predicate(isEven)`, `instanceOf(Date)`), so a diff shows
`- expected: predicate(isEven) / + actual: 5`. Lossy on non-function backends by design.

## Backlog

Each task is one sub-agent's unit of work, done in TDD style (tests first, then implementation,
with coverage), and is merged into the feature branch only after acceptance. Status: `[ ]` pending,
`[x]` done.

- [x] **1. Make `expressions` a first-class module**
  - Move `ExpressionRenderer`/`toString` out of `expressions.spec.ts` into `src/expressions.ts`
    and export `toString`.
  - Keep `src/index.ts` exporting `* as expressions`.
  - Update the render specs to import `toString` from `../src/expressions` instead of a local copy.
  - DoD: render specs green; `toString` is part of the public surface.

- [x] **2. Issue model + `ValidationResult` type change (foundation)**
  - Add `Issue`, `IssueCode`, and change `ValidationResult` to `[true] | [false, Issue[]]`.
  - Update `__invalid`, `FunctionRule`, `PredicateRule`, and every factory's signature.
  - Add `formatIssues(issues): string` that reproduces the current message strings.
  - DoD: `tsc --noEmit` clean; existing tests pass unchanged via `formatIssues`; emitted
    `lib/*.d.ts` uses the new `ValidationResult`.

- [x] **3. Precise error behavior in combinators**
  - Thread `path` in `__props`/`__elements`/`__arrayExact`/`__arrayOf` (structured, not string concat).
  - `oneOf`/`anyOf`: attach `unionErrors` on 0 matches; `oneOf` reports matched branches on multiple matches.
  - `allOf`: report the failing branch's issues.
  - `literal`/`re`/`strictEqual`/`predicate`/`instanceOf` populate `expected`/`actual`.
  - DoD: new specs assert `path`, `unionErrors`, `expected`/`actual`; existing message assertions still green.

- [x] **4. `ExpectedRenderer` + `expectedOf`**
  - Implement `ExpectedRenderer: ExpressionVisitor<unknown>` (D4); export `expectedOf(schema): unknown`.
  - Handle opaque matchers per D6.
  - DoD: specs assert expected descriptors for every node kind (literal, aString, re, objectShape,
    arrayOf, oneOf/allOf/anyOf, opaque matchers).

- [x] **5. Structural serializer `serialize`**
  - `serialize(value): Json` — cycle-safe, distinguishes `undefined` vs missing key, handles
    `NaN`/bigint/Date/RegExp.
  - DoD: specs for each edge case.

- [x] **6. Diff renderer `diffOf`**
  - `diffOf(issues): string` (D5) — group by path, render `-expected / +actual`.
  - Depends on tasks 2, 4, 5.
  - DoD: specs assert exact diff output for representative mismatches.

- [x] **7. Expose issues through `match`/`validate`/`AssertionError`**
  - `validate` returns `[true] | [false, Issue[]]`.
  - `match(...).with(...)` throws `AssertionError` carrying `issues`, `actual`, and the expected tree;
    `message` is the diff (when available) else `formatIssues`.
  - DoD: specs for `AssertionError.issues` and the message format.

- [x] **8. `match`/`validate` take the frontend; `Fn.*` becomes the function backend**
  - Route `ExpressionRule` through the `FunctionRenderer` backend inside `match`/`validate`.
  - Keep `Fn.*` as the function-backend namespace or re-export the frontend builders, without
    breaking existing import sites.
  - DoD: `match(x).with(someExpression)` and `validate(expr, x)` work; existing `Fn.*` imports still compile.

- [x] **9. Conformance + drift guard**
  - Conformance spec: for every rule, `expression → toFunction` ≡ direct factory, same issues.
  - Drift guard: type-level check that `keyof ExpressionVisitor` covers every exported factory.
  - DoD: conformance spec green; drift guard compiles and fails when a rule is added but not the visitor.

- [x] **10. Final verification + `lib/` reconcile**
  - `tsc --noEmit` clean (incl. `test/**`); full suite green (core + loose/strict/esm).
  - Grep `lib/*.d.ts` for the old `ValidationResult` string shape and `readonly` regressions (per `narrow.md`).
  - Rebuild `lib/` (a gitignored build artifact under `pckg.core/lib`) so the shipped artifact matches `src/`; verify it emits `expressions` and no old-shape/`readonly` regressions. It is NOT committed.
  - DoD: all suites green; emitted `.d.ts` clean.

## Workflow

- Dedicated feature branch: `feat/precise-diffable-errors`. All task branches merge into it.
- One sub-agent per backlog task; TDD — write failing tests first, implement, make green, keep coverage.
- Acceptance (Claude): review the diff, run the suite, merge the task branch into the feature branch,
  and flip `[ ]` → `[x]` in this file.
- Final acceptance (приёмка): review the whole feature branch; only after user approval merge to `master`.

## Out of scope

- OpenAPI/JSON-Schema renderer (future consumer; unblocked by Task 8's canonical expressions).
- Changing `oneOf`'s "exactly one" semantics — it stays a validation rule; it now reports richer issues.

## Risks / notes

- Changing `ValidationResult` touches every factory and ~200 tests — mechanical but wide (Task 2).
- Making expressions canonical changes the public API (`match` accepts `ExpressionRule`); decide the
  `Fn.*` compatibility in Task 8 before cutting a release.
- `Issue.expected` for opaque matchers is a descriptor, not a value — document it to avoid users
  treating it as a real value.
