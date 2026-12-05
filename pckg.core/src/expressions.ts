import * as Fn from './combinators.js';
import * as Lit from './literals.js';
import { __assert } from './assert.js';
import {
  __isArray,
  __isBoxedPrimitive,
  __isError,
  __isLiteral,
  __isObject,
  __typeOf,
  AtLeastTwoItems,
  Issue,
  ItemsOf,
  LiteralRule,
  LiteralTypes,
  Narrow,
  NarrowProps,
  PredicateRule,
  SchemaInput,
  serialize,
} from './types.js';
import type { FunctionRule } from './function-types.js';

export interface ExpressionVisitor<X> {
  literal(value: LiteralTypes): Built<X>;

  anything(): Built<X>;

  aBoolean(): Built<X>;

  aBigInt(): Built<X>;

  aNumber(): Built<X>;

  aString(options?: { length: number }): Built<X>;

  aDate(): Built<X>;

  nullable(schema: SchemaRule<any>): Built<X>;

  nullish(schema: SchemaRule<any>): Built<X>;

  optional(schema: SchemaRule<any>): Built<X>;

  oneOf(schemas: SchemaRule<any>[]): Built<X>;

  allOf(schemas: SchemaRule<any>[]): Built<X>;

  anyOf(schemas: SchemaRule<any>[]): Built<X>;

  objectShape(schema: ObjectRule<any>): Built<X>;

  objectLike(schema: ObjectRule<any>): Built<X>;

  re(rule: RegExp): Built<X>;

  strictEqual(value: unknown): Built<X>;

  instanceOf(ctor: abstract new (...args: any[]) => any, extraRule?: ObjectRule<any>): Built<X>;

  isPrototypedBy(ctor: abstract new (...args: any[]) => any): Built<X>;

  predicate(fn: PredicateRule<any>, message?: string): Built<X>;

  tuple(items: SchemaRule<any>[]): Built<X>;

  array(items: SchemaRule<any>[]): Built<X>;

  arrayOf(item: SchemaRule<any>, options?: { length: number }): Built<X>;
}

export type Built<X> = X;

type ExpressionType = keyof ExpressionVisitor<any>;

export declare const __infer: unique symbol;

/**
 * An expression rule - just like in the visitor pattern, but simpler - an acceptor
 */
export type ExpressionRule<T> = {
  /** Phantom type carrier — never present at runtime, binds T for Infer */
  readonly [__infer]?: T;

  type: ExpressionType;

  args?: any[];

  accept<X>(visitor: ExpressionVisitor<X>): Built<X>;
};

/**
 * A record rule or and object schema
 */
export type ObjectRule<T> = { [key in keyof T]: SchemaRule<T[key]> };

/**
 * A schema rule
 */
export type SchemaRule<T> = LiteralRule<T> | ExpressionRule<T> | ObjectRule<T>;

/**
 * Infer the type of a schema rule
 */
export type Infer<T> = T extends LiteralTypes
  ? T
  : T extends Error
    ? { name: string; message: string; stack?: string }
    : T extends PredicateRule<infer P>
      ? never
      : T extends ExpressionRule<infer P>
        ? P
        : T extends ObjectRule<infer P>
          ? { [K in keyof P]: Infer<P[K]> }
          : T extends object
            ? { [K in keyof T]: Infer<T[K]> }
            : never;

/**
 * A intersection of schema rule types
 */
export type InferIntersection<T> = T extends readonly [infer First, ...infer Rest]
  ? First extends SchemaRule<infer U>
    ? Rest extends any[]
      ? Infer<U> & InferIntersection<Rest>
      : Infer<U>
    : never
  : unknown;

abstract class __Exp<T> {
  declare readonly [__infer]?: T;

  type: ExpressionType = null as any;
  args: any[] = null as any;

  accept<X>(visitor: ExpressionVisitor<X>): Built<X> {
    return (visitor[this.type] as (...args: any[]) => Built<X>)(...this.args);
  }
}

class __literal<T extends LiteralTypes> extends __Exp<T> {
  constructor(
    readonly args: [T],
    readonly type = 'literal' as const
  ) {
    super();
  }
}

export function literal<const T extends LiteralTypes>(arg: T): ExpressionRule<T> {
  return new __literal([arg]);
}

class __anything extends __Exp<any> {
  constructor(
    readonly args: [] = [],
    readonly type = 'anything' as const
  ) {
    super();
  }
}

/**
 * A rule that matches any value
 * Warning: using this rule disables the type inference of the value. Avoid using it with the rules `anyOf`, `oneOf` and `allOf`.
 * */
export function anything(): ExpressionRule<any> {
  return new __anything();
}

class __aBoolean extends __Exp<boolean> {
  constructor(
    readonly args: [] = [],
    readonly type = 'aBoolean' as const
  ) {
    super();
  }
}

export function aBoolean(): ExpressionRule<boolean> {
  return new __aBoolean();
}

class __aBigInt extends __Exp<bigint> {
  constructor(
    readonly args: [] = [],
    readonly type = 'aBigInt' as const
  ) {
    super();
  }
}

export function aBigInt(): ExpressionRule<bigint> {
  return new __aBigInt();
}

class __aDate extends __Exp<Date> {
  constructor(
    readonly args: [] = [],
    readonly type = 'aDate' as const
  ) {
    super();
  }
}

export function aDate(): ExpressionRule<Date> {
  return new __aDate();
}

class __nullable<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>],
    readonly type = 'nullable' as const
  ) {
    super();
  }
}

export function nullable<T>(rule: Narrow<T>): ExpressionRule<Infer<T> | null> {
  __assert(rule != null, 'nullable null or undefined? interesting...');

  return new __nullable<Infer<T> | null>([rule as SchemaRule<any>]);
}

class __nullish<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>],
    readonly type = 'nullish' as const
  ) {
    super();
  }
}

export function nullish<T>(rule: Narrow<T>): ExpressionRule<Infer<T> | null | undefined> {
  __assert(rule != null, 'nullish null or undefined? interesting...');

  return new __nullish<Infer<T> | null | undefined>([rule as SchemaRule<any>]);
}

class __optional<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>],
    readonly type = 'optional' as const
  ) {
    super();
  }
}

export function optional<T>(rule: Narrow<T>): ExpressionRule<Infer<T> | undefined> {
  __assert(rule !== undefined, 'optional undefined? interesting...');

  return new __optional<Infer<T> | undefined>([rule as SchemaRule<any>]);
}

class __oneOf<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>[]],
    readonly type = 'oneOf' as const
  ) {
    super();
  }
}

export function oneOf<T, C extends AtLeastTwoItems<SchemaInput>>(
  ...items: NarrowProps<T> & C
): ExpressionRule<Infer<ItemsOf<T>>> {
  __assert(items.length >= 2, 'oneOf requires at least two arguments');

  return new __oneOf<Infer<ItemsOf<T>>>([items as SchemaRule<any>[]]);
}

class __allOf<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>[]],
    readonly type = 'allOf' as const
  ) {
    super();
  }
}

export function allOf<T, C extends AtLeastTwoItems<SchemaInput>>(
  ...rules: NarrowProps<T> & C
): ExpressionRule<InferIntersection<T>> {
  __assert(rules.length >= 2, 'allOf requires at least two arguments');

  return new __allOf<InferIntersection<T>>([rules as SchemaRule<any>[]]);
}

class __anyOf<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>[]],
    readonly type = 'anyOf' as const
  ) {
    super();
  }
}

export function anyOf<T, C extends AtLeastTwoItems<SchemaInput>>(
  ...items: NarrowProps<T> & C
): ExpressionRule<Infer<ItemsOf<T>>> {
  __assert(items.length >= 2, 'anyOf requires at least two arguments');

  return new __anyOf<Infer<ItemsOf<T>>>([items as SchemaRule<any>[]]);
}

class __aNumber extends __Exp<number> {
  constructor(
    readonly args: [] = [],
    readonly type = 'aNumber' as const
  ) {
    super();
  }
}

export function aNumber(): ExpressionRule<number> {
  return new __aNumber();
}

class __aString extends __Exp<string> {
  constructor(
    readonly args: [] | [{ length: number }],
    readonly type = 'aString' as const
  ) {
    super();
  }
}

export function aString(options?: { length: number }): ExpressionRule<string> {
  return new __aString(options == null ? [] : [options]);
}

class __re extends __Exp<string> {
  constructor(
    readonly args: [RegExp],
    readonly type = 're' as const
  ) {
    super();
  }
}

export function re(rule: RegExp): ExpressionRule<string> {
  __assert(rule != null && __typeOf(rule) === '[object RegExp]', 'rule must be a RegExp');
  __assert(!rule.global && !rule.sticky, 'stateful regex (/g or /y) is not supported');

  return new __re([rule]);
}

class __strictEqual<T> extends __Exp<T> {
  constructor(
    readonly args: [unknown],
    readonly type = 'strictEqual' as const
  ) {
    super();
  }
}

export function strictEqual<T>(value: Narrow<T> | T): ExpressionRule<T> {
  return new __strictEqual<T>([value]);
}

class __instanceOf<T> extends __Exp<T> {
  constructor(
    readonly args: [abstract new (...args: any[]) => any] | [abstract new (...args: any[]) => any, ObjectRule<any>],
    readonly type = 'instanceOf' as const
  ) {
    super();
  }
}

export function instanceOf<T>(ctor: abstract new (...args: any[]) => T): ExpressionRule<T>;
export function instanceOf<T, S extends ObjectRule<any> = ObjectRule<any>>(
  ctor: abstract new (...args: any[]) => T,
  extraRule?: S
): ExpressionRule<T & Infer<S>>;
export function instanceOf<T, S extends ObjectRule<any> = ObjectRule<any>>(
  ctor: abstract new (...args: any[]) => T,
  extraRule?: S
): ExpressionRule<T & Infer<S>> {
  __assert(__typeOf(ctor) === '[object Function]' && ctor.prototype != null, 'argument must be a constructor function');

  return new __instanceOf<T & Infer<S>>(extraRule == null ? [ctor] : [ctor, extraRule]);
}

class __isPrototypedBy<T> extends __Exp<T> {
  constructor(
    readonly args: [abstract new (...args: any[]) => any],
    readonly type = 'isPrototypedBy' as const
  ) {
    super();
  }
}

export function isPrototypedBy<T>(ctor: abstract new (...args: any[]) => T): ExpressionRule<T> {
  __assert(__typeOf(ctor) === '[object Function]' && ctor.prototype != null, 'argument must be a constructor function');

  return new __isPrototypedBy<T>([ctor]);
}

class __predicate<T> extends __Exp<T> {
  constructor(
    readonly args: [PredicateRule<any>] | [PredicateRule<any>, string],
    readonly type = 'predicate' as const
  ) {
    super();
  }
}

export function predicate<T>(fn: PredicateRule<T>, message?: string): ExpressionRule<T> {
  __assert(typeof fn === 'function', 'predicate requires a function argument');

  return new __predicate<T>(message == null ? [fn] : [fn, message]);
}

class __objectShape<T> extends __Exp<T> {
  constructor(
    readonly args: [ObjectRule<any>],
    readonly type = 'objectShape' as const
  ) {
    super();
  }
}

export function objectShape<T>(rule: NarrowProps<T> & object): ExpressionRule<Infer<T>> {
  __assert(rule != null, 'object shape rule cannot be null or undefined');

  return new __objectShape<Infer<T>>([rule as ObjectRule<any>]);
}

class __objectLike<T> extends __Exp<T> {
  constructor(
    readonly args: [ObjectRule<any>],
    readonly type = 'objectLike' as const
  ) {
    super();
  }
}

export function objectLike<T>(rule: NarrowProps<T> & object): ExpressionRule<Infer<T>> {
  __assert(rule != null, 'object like rule cannot be null or undefined');

  return new __objectLike<Infer<T>>([rule as ObjectRule<any>]);
}

class __tuple<T> extends __Exp<T> {
  constructor(
    readonly args: [readonly SchemaRule<any>[]],
    readonly type = 'tuple' as const
  ) {
    super();
  }
}

export function tuple<T>(items: Narrow<T> & readonly SchemaRule<any>[]): ExpressionRule<Infer<T>> {
  return new __tuple<Infer<T>>([items]);
}

class __array<T> extends __Exp<T> {
  constructor(
    readonly args: [readonly SchemaRule<any>[]],
    readonly type = 'array' as const
  ) {
    super();
  }
}

export function array<T>(items: Narrow<T> & readonly SchemaRule<any>[]): ExpressionRule<Infer<ItemsOf<T>>[]> {
  return new __array<Infer<ItemsOf<T>>[]>([items]);
}

class __arrayOf<T> extends __Exp<T> {
  constructor(
    readonly args: [SchemaRule<any>] | [SchemaRule<any>, { length: number }],
    readonly type = 'arrayOf' as const
  ) {
    super();
  }
}

export function arrayOf<T>(rule: Narrow<T>, options?: { length: number }): ExpressionRule<Infer<T>[]> {
  return new __arrayOf<Infer<T>[]>(options == null ? [rule] : [rule, options]);
}

/**
 * @internal
 */
export function __isExpression(value: any): value is ExpressionRule<any> {
  return value instanceof __Exp;
}

/**
 * @internal
 */
export function __toExpression<T extends SchemaRule<any>>(schema: T): ExpressionRule<Infer<T>> {
  if (__isExpression(schema)) {
    return schema;
  }
  if (typeof schema === 'function') {
    throw new Error('bare functions are not supported by expressions');
  }
  if (__isLiteral(schema)) {
    return literal(schema) as ExpressionRule<Infer<T>>;
  }
  if (__isArray(schema)) {
    return array(schema.map((item) => __toExpression(item)) as any) as ExpressionRule<Infer<T>>;
  }
  if (__isError(schema)) {
    const ctor = schema.constructor as any;
    const message = schema.message;

    return instanceOf(ctor, { /*name, too strict*/ message, ...(schema as any) }) as ExpressionRule<Infer<T>>;
  }
  if (__isObject(schema)) {
    return objectShape(schema) as ExpressionRule<Infer<T>>;
  }
  if (__isBoxedPrimitive(schema)) {
    throw new Error(
      'boxed primitives are not supported as schemas; use aString()/aNumber()/aBoolean()/aBigInt() or literal()'
    );
  }

  throw new Error('hell knows');
}

type FnRendered = Built<FunctionRule<any>>;

const FunctionRenderer = new (class implements ExpressionVisitor<FunctionRule<any>> {
  literal<T extends LiteralTypes>(value: T): FnRendered {
    return Lit.literal(value);
  }

  anything(): FnRendered {
    return Lit.anything();
  }

  aBoolean(): FnRendered {
    return Lit.aBoolean();
  }

  aBigInt(): FnRendered {
    return Lit.aBigInt();
  }

  aNumber(): FnRendered {
    return Lit.aNumber();
  }

  aString(options?: { length: number }): FnRendered {
    return Lit.aString(options);
  }

  aDate(): FnRendered {
    return Lit.aDate();
  }

  nullable(schema: SchemaRule<any>): FnRendered {
    const expression = __toExpression(schema);

    return Fn.nullable(expression.accept(this));
  }

  nullish(schema: SchemaRule<any>): FnRendered {
    const expression = __toExpression(schema);

    return Fn.nullish(expression.accept(this));
  }

  optional(schema: SchemaRule<any>): FnRendered {
    const expression = __toExpression(schema);

    return Fn.optional(expression.accept(this));
  }

  oneOf(schema: SchemaRule<any>[]): FnRendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return Fn.oneOf(...(items as any));
  }

  allOf(schema: SchemaRule<any>[]): FnRendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return Fn.allOf(...(items as any));
  }

  anyOf(schema: SchemaRule<any>[]): FnRendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return Fn.anyOf(...(items as any));
  }

  re(rule: RegExp): FnRendered {
    return Lit.re(rule);
  }

  strictEqual(value: unknown): FnRendered {
    return Fn.strictEqual(value);
  }

  instanceOf(ctor: abstract new (...args: any[]) => any, extraRule?: ObjectRule<any>): FnRendered {
    if (!extraRule) {
      return Fn.instanceOf(ctor);
    }

    const entries = Object.entries(extraRule).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    return Fn.instanceOf(ctor, Object.fromEntries(entries));
  }

  isPrototypedBy(ctor: abstract new (...args: any[]) => any): FnRendered {
    return Fn.isPrototypedBy(ctor);
  }

  predicate(fn: PredicateRule<any>, message?: string): FnRendered {
    return Fn.predicate(fn, message);
  }

  objectShape(schema: ObjectRule<any>): FnRendered {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    const record = Object.fromEntries(entries);

    return Fn.objectShape(record);
  }

  objectLike(schema: ObjectRule<any>): FnRendered {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    const record = Object.fromEntries(entries);

    return Fn.objectLike(record);
  }

  tuple(schema: SchemaRule<any>[]): FnRendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return Fn.tuple(items);
  }

  array(schema: SchemaRule<any>[]): FnRendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return Fn.array(items);
  }

  arrayOf(schema: SchemaRule<any>, options?: { length: number }): FnRendered {
    const expression = __toExpression(schema);

    return Fn.arrayOf(expression.accept(this), options);
  }
})();

export function toFunction<T>(expression: ExpressionRule<T>): FunctionRule<T> {
  return expression.accept(FunctionRenderer);
}

function renderLiteral(value: unknown, seen: WeakSet<object> = new WeakSet()): string {
  if (typeof value === 'string') return JSON.stringify(value);
  if (value instanceof Date) return JSON.stringify(value);

  if (value !== null && typeof value === 'object' && !(value instanceof RegExp)) {
    if (seen.has(value)) return JSON.stringify('[Circular]');
    seen.add(value);

    const rendered = Array.isArray(value)
      ? `[${value.map((item) => renderLiteral(item, seen)).join(',')}]`
      : `{${Object.keys(value)
          .map((key) => `${JSON.stringify(key)}:${renderLiteral((value as any)[key], seen)}`)
          .join(',')}}`;

    seen.delete(value);
    return rendered;
  }

  if (Object.is(value, -0)) return '-0';
  return String(serialize(value));
}

type Rendered = Built<string>;

const ExpressionRenderer = new (class implements ExpressionVisitor<string> {
  literal<T>(value: T): Rendered {
    return `exact(${renderLiteral(value)})`;
  }

  anything(): Rendered {
    return 'anything()';
  }

  aBoolean(): Rendered {
    return 'aBoolean()';
  }

  aBigInt(): Built<string> {
    return 'aBigInt()';
  }

  aNumber(): Rendered {
    return 'aNumber()';
  }

  aString(options?: { length: number }): Rendered {
    return options == null ? 'aString()' : `aString(${JSON.stringify(options)})`;
  }

  aDate(): Rendered {
    return 'aDate()';
  }

  nullable(schema: SchemaRule<any>): Rendered {
    const expression = __toExpression(schema);

    return `nullable(${expression.accept(this)})`;
  }

  nullish(schema: SchemaRule<any>): Rendered {
    const expression = __toExpression(schema);

    return `nullish(${expression.accept(this)})`;
  }

  optional(schema: SchemaRule<any>): Rendered {
    const expression = __toExpression(schema);

    return `optional(${expression.accept(this)})`;
  }

  oneOf(schema: SchemaRule<any>[]): Rendered {
    const args = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return `oneOf(${args.join(', ')})`;
  }

  allOf(schema: SchemaRule<any>[]): Rendered {
    const args = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return `allOf(${args.join(', ')})`;
  }

  anyOf(schema: SchemaRule<any>[]): Rendered {
    const args = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return `anyOf(${args.join(', ')})`;
  }

  re(rule: RegExp): Rendered {
    return `re(${rule.toString()})`;
  }

  strictEqual(value: unknown): Rendered {
    return `strictEqual(${renderLiteral(value)})`;
  }

  instanceOf(ctor: abstract new (...args: any[]) => any, extraRule?: ObjectRule<any>): Rendered {
    if (!extraRule) {
      return `instanceOf(${ctor.name})`;
    }

    const entries = Object.entries(extraRule).map(([key, value]) => {
      const expression = __toExpression(value);

      return `${key}: ${expression.accept(this)}`;
    });

    return `instanceOf(${ctor.name}, { ${entries.join(', ')} })`;
  }

  isPrototypedBy(ctor: abstract new (...args: any[]) => any): Rendered {
    return `isPrototypedBy(${ctor.name})`;
  }

  predicate(fn: PredicateRule<any>, message?: string): Rendered {
    const name = fn.name || '<anonymous>';

    return message == null ? `predicate(${name})` : `predicate(${name}, ${JSON.stringify(message)})`;
  }

  objectShape(schema: ObjectRule<any>): Rendered {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return `${key}: ${expression.accept(this)}`;
    });

    return `objectShape({ ${entries.join(', ')} })`;
  }

  objectLike(schema: ObjectRule<any>): Rendered {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return `${key}: ${expression.accept(this)}`;
    });

    return `objectLike({ ${entries.join(', ')} })`;
  }

  tuple(schema: SchemaRule<any>[]): Rendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return `tuple([${items.join(', ')}])`;
  }

  array(schema: SchemaRule<any>[]): Rendered {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return `array([${items.join(', ')}])`;
  }

  arrayOf(schema: SchemaRule<any>, options?: { length: number }): Rendered {
    const expression = __toExpression(schema);

    return options == null
      ? `arrayOf(${expression.accept(this)})`
      : `arrayOf(${expression.accept(this)}, ${JSON.stringify(options)})`;
  }
})();

export function toString(expression: ExpressionRule<any>): string {
  return expression.accept(ExpressionRenderer);
}

type Expected = Built<unknown>;

const ExpectedRenderer = new (class implements ExpressionVisitor<unknown> {
  literal(value: LiteralTypes): Expected {
    return value;
  }

  anything(): Expected {
    return 'anything()';
  }

  aBoolean(): Expected {
    return '<boolean>';
  }

  aBigInt(): Expected {
    return '<bigint>';
  }

  aNumber(): Expected {
    return '<number>';
  }

  aString(options?: { length: number }): Expected {
    return options == null ? '<string>' : { type: 'string', length: options.length };
  }

  aDate(): Expected {
    return '<date>';
  }

  nullable(schema: SchemaRule<any>): Expected {
    const expression = __toExpression(schema);

    return { $nullable: expression.accept(this) };
  }

  nullish(schema: SchemaRule<any>): Expected {
    const expression = __toExpression(schema);

    return { $nullish: expression.accept(this) };
  }

  optional(schema: SchemaRule<any>): Expected {
    const expression = __toExpression(schema);

    return { $optional: expression.accept(this) };
  }

  oneOf(schema: SchemaRule<any>[]): Expected {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return { oneOf: items };
  }

  allOf(schema: SchemaRule<any>[]): Expected {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return { allOf: items };
  }

  anyOf(schema: SchemaRule<any>[]): Expected {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return { anyOf: items };
  }

  re(rule: RegExp): Expected {
    return rule.toString();
  }

  strictEqual(value: unknown): Expected {
    return `strictEqual(${renderLiteral(value)})`;
  }

  instanceOf(ctor: abstract new (...args: any[]) => any, extraRule?: ObjectRule<any>): Expected {
    if (!extraRule) {
      return `instanceOf(${ctor.name})`;
    }

    const entries = Object.entries(extraRule).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    return Object.fromEntries(entries);
  }

  isPrototypedBy(ctor: abstract new (...args: any[]) => any): Expected {
    return `isPrototypedBy(${ctor.name})`;
  }

  predicate(fn: PredicateRule<any>, message?: string): Expected {
    const name = fn.name || '<anonymous>';

    return message == null ? `predicate(${name})` : `predicate(${name}, ${JSON.stringify(message)})`;
  }

  objectShape(schema: ObjectRule<any>): Expected {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    return Object.fromEntries(entries);
  }

  objectLike(schema: ObjectRule<any>): Expected {
    const entries = Object.entries(schema).map(([key, value]) => {
      const expression = __toExpression(value);

      return [key, expression.accept(this)] as const;
    });

    return Object.fromEntries(entries);
  }

  tuple(schema: SchemaRule<any>[]): Expected {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return items;
  }

  array(schema: SchemaRule<any>[]): Expected {
    const items = schema.map((item) => {
      const expression = __toExpression(item);

      return expression.accept(this);
    });

    return items;
  }

  arrayOf(schema: SchemaRule<any>, options?: { length: number }): Expected {
    const expression = __toExpression(schema);

    if (options?.length != null) {
      return Array.from({ length: options.length }, () => expression.accept(this));
    }

    return [expression.accept(this)];
  }
})();

export function expectedOf<T extends SchemaRule<any>>(schema: T): unknown {
  return __toExpression(schema).accept(ExpectedRenderer);
}

const NULLABLE_WRAPPERS = new Set(['$nullable', '$optional', '$nullish']);

function unwrapWrappers(value: unknown): { value: unknown; nullable: boolean } {
  let current = value;
  let nullable = false;

  while (current != null && typeof current === 'object' && !Array.isArray(current)) {
    const keys = Object.keys(current);
    if (keys.length === 1 && NULLABLE_WRAPPERS.has(keys[0])) {
      nullable = true;
      current = (current as Record<string, unknown>)[keys[0]];
    } else {
      break;
    }
  }

  return { value: current, nullable };
}

function at(tree: unknown, path: PropertyKey[]): unknown {
  let current: unknown = tree;
  for (const segment of path) {
    if (current == null || typeof current !== 'object') return undefined;
    current = (current as Record<PropertyKey, unknown>)[segment];
  }
  return current;
}

/**
 * Walk the expected descriptor tree along a runtime issue path. `nullable`/`optional`/
 * `nullish` wrappers are path-transparent, so they are pierced here and the segment they
 * wrap is marked nullable (rendered as `?`).
 */
function walkExpected(tree: unknown, path: PropertyKey[]): { value: unknown; nullable: Set<number> } {
  let current = tree;
  const nullable = new Set<number>();

  for (let i = 0; i < path.length; i++) {
    if (current == null || typeof current !== 'object') {
      return { value: undefined, nullable };
    }

    const unwrapped = unwrapWrappers(current);
    if (unwrapped.nullable && i >= 1) {
      nullable.add(i - 1);
    }
    current = unwrapped.value;

    if (current == null || typeof current !== 'object') {
      return { value: undefined, nullable };
    }

    const segment = path[i];

    // An arrayOf descriptor is materialized as a single-element array; treat it as a
    // template when a numeric segment points past its only slot.
    if (Array.isArray(current) && typeof segment === 'number' && segment >= current.length && current.length === 1) {
      current = current[0];
      continue;
    }

    current = (current as Record<PropertyKey, unknown>)[segment];
  }

  const leaf = unwrapWrappers(current);
  if (leaf.nullable && path.length >= 1) {
    nullable.add(path.length - 1);
  }

  return { value: leaf.value, nullable };
}

function formatPath(path: PropertyKey[], nullable: Set<number> = new Set()): string {
  return path.reduce<string>((acc, segment, i) => {
    const rendered = typeof segment === 'number' ? `[${segment}]` : acc ? `.${String(segment)}` : String(segment);
    const joined = `${acc}${rendered}`;
    return nullable.has(i) ? `${joined}?` : joined;
  }, '');
}

function render(value: unknown): string {
  if (value === undefined) return 'undefined';
  if (typeof value === 'string') return value;
  return JSON.stringify(value) ?? 'undefined';
}

export function diffOf(schema: SchemaRule<any>, actual: unknown, issues: Issue[]): string {
  const expected = serialize(expectedOf(schema));
  const actualTree = serialize(actual);

  return issues
    .map((issue) => {
      const { value: exp, nullable } = walkExpected(expected, issue.path);
      const act = at(actualTree, issue.path);
      const path = formatPath(issue.path, nullable);
      const lines: string[] = [];
      if (path) lines.push(path);
      lines.push(`- expected: ${render(exp)}`);
      lines.push(`+ actual: ${render(act)}`);
      return lines.join('\n');
    })
    .join('\n\n');
}
