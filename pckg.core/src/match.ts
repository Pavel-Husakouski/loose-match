import { __toFunction } from './combinators.js';
import { __isExpression, __toExpression, diffOf, expectedOf, Infer, SchemaRule, toFunction } from './expressions.js';
import { formatIssues, Issue, ValidationResult } from './types.js';

/**
 * Detect whether a raw schema tree contains an ExpressionRule. A tree that mixes
 * expressions with bare FunctionRules is out of contract; the expression compiler
 * rejects the FunctionRules, and the resulting error must not be swallowed.
 */
function containsExpression(value: any, seen = new WeakSet<object>()): boolean {
  if (__isExpression(value)) {
    return true;
  }
  if (value === null || typeof value !== 'object') {
    return false;
  }
  if (seen.has(value)) {
    return false;
  }

  seen.add(value);

  return Array.isArray(value)
    ? value.some((item) => containsExpression(item, seen))
    : Object.values(value).some((item) => containsExpression(item, seen));
}

/**
 * Resolve a schema to its validation rule. Expression schemas are routed through
 * the function backend; raw schemas (literals/arrays/objects) may contain nested
 * ExpressionRules, so they are converted through the expression frontend first —
 * mirroring how the function API treats a bare object as `objectShape`. Bare
 * functions (`Fn.*` FunctionRules) and raw trees built entirely from them fall
 * back to the plain combinator resolution; mixed expression/function trees are
 * rejected instead of being silently misvalidated.
 */
function ruleOf(schema: SchemaRule<any>) {
  if (__isExpression(schema)) {
    return toFunction(schema as any);
  }

  try {
    return toFunction(__toExpression(schema) as any);
  } catch (err) {
    if (typeof schema === 'function' || !containsExpression(schema)) {
      return __toFunction(schema as any);
    }
    throw err;
  }
}

/**
 * Resolve the failure message (diff when the schema is expression-compatible,
 * otherwise the flat formatted issues) and the expected descriptor tree.
 */
function diffMessage(schema: SchemaRule<any>, actual: unknown, issues: Issue[]): { message: string; expected: unknown } {
  try {
    return { message: diffOf(schema, actual, issues), expected: expectedOf(schema) };
  } catch {
    // schema is not expression-compatible (e.g. a bare FunctionRule) — fall back
    return { message: formatIssues(issues), expected: undefined };
  }
}

/**
 * Guard a rule's return value against the `ValidationResult` contract. A rule
 * that returns anything else (e.g. a malformed bare function returning
 * `undefined` or `true`) fails loudly instead of leaking a non-result to callers.
 */
function __assertResult(result: unknown): ValidationResult<any> {
  if (
    Array.isArray(result) &&
    ((result[0] === true && result.length === 1) || (result[0] === false && Array.isArray(result[1])))
  ) {
    return result as unknown as ValidationResult<any>;
  }

  throw new Error('rule returned an invalid result; expected [true] or [false, Issue[]]');
}

/**
 * An assertion function
 */
export function match(actual: unknown) {
  return {
    with(schema: SchemaRule<any>, fn?: (arg: any) => any) {
      const rule = ruleOf(schema);
      const [succeed, issues] = __assertResult(rule(actual));

      if (succeed) {
        return;
      }

      const { message, expected } = diffMessage(schema, actual, issues);
      const exception = fn ? fn({ message, actual, schema }) : null;

      // A falsy return from the callback suppresses the failure; a returned Error
      // is thrown as-is, while any other truthy value falls back to the default
      // AssertionError instead of being thrown raw.
      if (fn && !exception) {
        return;
      }

      throw exception instanceof Error ? exception : new AssertionError(message, actual, expected, issues);
    },
  };
}

/**
 * An assertion error
 */
export class AssertionError extends Error {
  constructor(
    message: string,
    public actual: any,
    public expected: any,
    public issues?: Issue[]
  ) {
    super(message);
    this.name = 'AssertionError';
  }
}

/**
 * Validate a value against a schema
 * @param schema The schema to validate against
 * @param value The value to validate
 * @returns The validation result
 */
export function validate<T extends SchemaRule<any>>(schema: T, value: unknown): ValidationResult<Infer<T>> {
  const rule = ruleOf(schema);

  return __assertResult(rule(value as any));
}
