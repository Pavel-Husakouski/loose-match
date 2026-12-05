/**
 * A valid result
 */
export type Valid<T> = readonly [true];
/**
 * The code of an issue
 */
export type IssueCode =
  | 'invalid' | 'type' | 'literal' | 'regex' | 'arity' | 'union' | 'predicate' | 'ref';

/**
 * A structured validation issue
 */
export type Issue = {
  path: PropertyKey[];
  code: IssueCode;
  message: string;
  expected?: unknown;
  actual?: unknown;
  unionErrors?: Issue[][];
};

/**
 * An invalid result
 */
export type Invalid<T> = readonly [false, Issue[]];
/**
 * A validation result
 */
export type ValidationResult<T = any> = Valid<T> | Invalid<T>;

/**
 * A predicate rule
 */
export type PredicateRule<T> = (a: T) => boolean | void | never;

/**
 * The set of types that can be compared by value
 */
export type LiteralTypes = boolean | string | number | bigint | symbol | null | undefined | Date | RegExp;

/**
 * A literal rule
 */
export type LiteralRule<T> = T extends LiteralTypes ? T : never;

/**
 * Infer the item type of an array
 */
export type ItemsOf<T> = T extends readonly (infer P)[] ? P : never;

export type AtLeastTwoItems<T extends any> = [T, T, ...T[]];

/**
 * The set of types eligible for literal narrowing (see {@link Narrow})
 */
type Narrowable = string | number | bigint | boolean | symbol;

/**
 * Any callable value (a predicate or a rule). {@link Narrow} passes function-valued
 * schema arguments through untouched instead of literal-narrowing their members.
 */
type AnyFunction = (...args: any[]) => any;

/**
 * The recursive worker behind {@link Narrow}; not intended for direct use.
 * Note: referenced by the public `Narrow` type, so it must survive `stripInternal`.
 */
export type NarrowRaw<A> =
  | (A extends [] ? [] : never)
  | (A extends Narrowable ? A : never)
  | { [K in keyof A]: A[K] extends AnyFunction ? A[K] : NarrowRaw<A[K]> };

/**
 * Blocks literal widening by the shape of the inference target, without stamping
 * `readonly` the way a `const` type parameter would.
 */
export type Narrow<A> = A extends AnyFunction
  ? A
  : A extends Error
    ? { name: string; message: string; stack?: string }
    : A extends []
      ? A
      : NarrowRaw<A>;

/**
 * Distributes {@link Narrow} over the elements of a variadic argument tuple.
 * The type parameter must stay unconstrained — any constraint re-widens literals
 * inside object and array arguments.
 */
export type NarrowEach<T> = { [K in keyof T]: Narrow<T[K]> };

/**
 * Anything acceptable as a schema argument. Used as the constraint of the auxiliary
 * type parameter in variadic combinators: a constraint containing the {@link Narrowable}
 * primitives keeps bare literal arguments (`anyOf('1', '2')`) from widening, which the
 * unconstrained {@link NarrowEach} parameter alone cannot do.
 */
export type SchemaInput = Narrowable | object | null | undefined;

/**
 * A per-property {@link Narrow} with a plain fallback. Properties that survive the
 * Narrow round-trip get literal inference; exotic values that cannot round-trip the
 * mapped type (e.g. Error instances, whose `cause?: unknown` reconstructs as `{}`)
 * still type-check via the bare property type, at the cost of widened inference for
 * the whole argument.
 */
export type NarrowProps<T> = { [K in keyof T]: Narrow<T[K]> | T[K] };

/**
 * @internal
 */
export function __invalid(
  message: string,
  code: IssueCode = 'invalid',
  extra?: { expected?: unknown; actual?: unknown; unionErrors?: Issue[][] }
): ValidationResult {
  const issue: Issue = { path: [], code, message };
  if (extra) {
    if ('expected' in extra) issue.expected = extra.expected;
    if ('actual' in extra) issue.actual = extra.actual;
    if ('unionErrors' in extra) issue.unionErrors = extra.unionErrors;
  }
  return [false, [issue]];
}

/**
 * Format a list of issues into a flat message
 */
export function formatIssues(issues: Issue[]): string {
  return issues
    .map((issue) => {
      // Mirror `formatPath` in expressions.ts (minus its nullable `?` suffix):
      // a numeric segment is `[n]`; a string segment is bare when first and
      // `.str` otherwise, e.g. `['id', 0]` -> `id[0]`, `[0, 2]` -> `[0][2]`.
      const prefix = issue.path.reduce<string>(
        (acc, segment) =>
          typeof segment === 'number'
            ? `${acc}[${segment}]`
            : acc
              ? `${acc}.${String(segment)}`
              : String(segment),
        ''
      );
      return prefix ? `${prefix} ${issue.message}` : issue.message;
    })
    .join('; ');
}

/**
 * @internal
 */
export type __TypeOf =
  | '[object String]'
  | '[object Number]'
  | '[object Boolean]'
  | '[object Null]'
  | '[object Undefined]'
  | '[object Date]'
  | '[object RegExp]'
  | '[object BigInt]'
  | '[object Symbol]'
  | '[object Object]'
  | '[object Error]'
  | '[object Function]';

/**
 * @internal
 */
export function __isLiteral(value: any): value is LiteralTypes {
  return (
    value === null ||
    value === undefined ||
    typeof value === 'string' ||
    typeof value === 'number' ||
    typeof value === 'bigint' ||
    typeof value === 'boolean' ||
    typeof value === 'symbol' ||
    __typeOf(value) === '[object Date]' ||
    __typeOf(value) === '[object RegExp]'
  );
}

/**
 * @internal
 */
export function __isArray(schema: unknown): schema is any[] {
  return Array.isArray(schema);
}

/**
 * @internal
 */
export function __typeOf(v: any): __TypeOf {
  try {
    return Object.prototype.toString.call(v) as __TypeOf;
  } catch {
    // `Object.prototype.toString` reads `Symbol.toStringTag`, which may be a
    // throwing getter, and it traverses Proxy get traps; a revoked Proxy also
    // throws. Report a neutral type instead of letting a hostile value abort
    // validation with its own raw error.
    return '[object Object]';
  }
}

const __boxedPrimitiveTypes: ReadonlySet<__TypeOf> = new Set<__TypeOf>([
  '[object String]',
  '[object Number]',
  '[object Boolean]',
  '[object BigInt]',
  '[object Symbol]',
]);

/**
 * @internal
 * True for wrapper objects such as `new String('x')` or `Object(1n)`, which
 * `Object.prototype.toString` reports exactly like their primitive forms.
 */
export function __isBoxedPrimitive(value: unknown): boolean {
  return typeof value === 'object' && value !== null && __boxedPrimitiveTypes.has(__typeOf(value));
}

/**
 * @internal
 */
export function __isObject(value: unknown): value is Record<string, any> {
  return __typeOf(value) === '[object Object]';
}

/**
 * @internal
 */
export function __isError(schema: unknown): schema is Error {
  return __typeOf(schema) === '[object Error]';
}

/**
 * @internal
 */
export const __valid = [true] as const;

/**
 * @internal
 */
export function __stringify(value: any): string {
  const type = __typeOf(value);
  const render = __typeRender[type];

  if (render) {
    return render(value);
  }

  return type;
}

/**
 * A JSON-like tree produced by {@link serialize}
 */
export type Json =
  | null
  | boolean
  | number
  | string
  | Json[]
  | { [key: string]: Json };

/**
 * Serialize any value into a JSON-like tree for structural diffing.
 *
 * Cycle safe: an object is rendered as `'[Circular]'` only while it is an active
 * ancestor, so a value shared between two branches is serialized in each of them.
 * `undefined` becomes the string `'undefined'`, which keeps an own key distinct
 * from a missing key.
 */
export function serialize(value: unknown, seen: WeakSet<object> = new WeakSet()): Json {
  if (value === null) return null;
  if (value === undefined) return 'undefined';

  const t = typeof value;
  if (t === 'boolean' || t === 'string') return value as boolean | string;
  if (t === 'number') {
    if (Number.isNaN(value)) return 'NaN';
    if (value === Infinity) return 'Infinity';
    if (value === -Infinity) return '-Infinity';
    return value as number;
  }
  if (t === 'bigint') return `${value}n`;
  if (t === 'symbol') return `Symbol(${(value as symbol).description ?? ''})`;
  if (t === 'function') return `[Function: ${(value as Function).name || '<anonymous>'}]`;

  if (__typeOf(value) === '[object Date]') {
    const date = value as Date;
    return Number.isNaN(date.getTime()) ? 'Invalid Date' : date.toISOString();
  }
  if (__typeOf(value) === '[object RegExp]') return (value as RegExp).toString();

  if (seen.has(value)) return '[Circular]';
  seen.add(value);

  let result: Json;
  if (Array.isArray(value)) {
    const arr: Json[] = [];
    for (let i = 0; i < value.length; i++) {
      // A hole is not an explicit `undefined`: keep them distinct so a sparse
      // array does not silently collapse onto `[undefined, ...]`.
      arr.push(Object.prototype.hasOwnProperty.call(value, i) ? serialize(value[i], seen) : '[hole]');
    }
    result = arr;
  } else if (__typeOf(value) === '[object Error]') {
    const error = value as Error;
    // `name` and `message` are non-enumerable, so include them explicitly and
    // merge any own enumerable properties (e.g. `code`, `cause`).
    const obj: { [key: string]: Json } = {
      name: serialize(error.name, seen),
      message: serialize(error.message, seen),
    };
    const keys = [
      ...Object.keys(error),
      ...Object.getOwnPropertySymbols(error).filter((s) =>
        Object.prototype.propertyIsEnumerable.call(error, s),
      ),
    ];
    for (const key of keys) {
      if (key === 'name' || key === 'message') continue;
      // Encode a symbol key with a `[Symbol(...)]` prefix so it cannot collapse
      // into an identically-named string key.
      const k = typeof key === 'symbol' ? `[Symbol(${key.description ?? ''})]` : key;
      // Same data-property definition as the plain-object branch, so an own
      // `__proto__` key on the Error cannot pollute the returned prototype.
      Object.defineProperty(obj, k, {
        value: serialize((error as any)[key], seen),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    result = obj;
  } else {
    const obj: { [key: string]: Json } = {};
    const keys = [
      ...Object.keys(value),
      ...Object.getOwnPropertySymbols(value).filter((s) =>
        Object.prototype.propertyIsEnumerable.call(value, s),
      ),
    ];
    for (const key of keys) {
      // Encode a symbol key with a `[Symbol(...)]` prefix so it cannot collapse
      // into an identically-named string key.
      const k = typeof key === 'symbol' ? `[Symbol(${key.description ?? ''})]` : key;
      // Define as a data property so an own `__proto__` key cannot invoke the
      // inherited setter and pollute the returned tree's prototype.
      Object.defineProperty(obj, k, {
        value: serialize((value as any)[key], seen),
        enumerable: true,
        writable: true,
        configurable: true,
      });
    }
    result = obj;
  }

  seen.delete(value);
  return result;
}

/**
 * @internal
 */
export const __typeRender: Record<__TypeOf, (value: any) => string> = {
  '[object String]': (value: any) => `String ${__isBoxedPrimitive(value) ? '[boxed] ' : ''}${value}`,
  '[object Number]': (value: any) => `Number ${__isBoxedPrimitive(value) ? '[boxed] ' : ''}${value}`,
  '[object Boolean]': (value: any) => `Boolean ${__isBoxedPrimitive(value) ? '[boxed] ' : ''}${value}`,
  '[object Null]': () => `null`,
  '[object Undefined]': () => `undefined`,
  '[object Date]': (value: any) =>
    `Date ${Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString()}`,
  '[object RegExp]': (value: any) => `RegExp ${value}`,
  '[object BigInt]': (value: any) => `BigInt ${__isBoxedPrimitive(value) ? '[boxed] ' : ''}${value}`,
  '[object Symbol]': (value: any) => `Symbol ${value.toString()}`,
  '[object Object]': () => `[object Object]`,
  '[object Error]': (value: any) => `${value.name} ${value.message}`,
  '[object Function]': (value: Function) => `function ${value.name || '<anonymous>'}`,
};
