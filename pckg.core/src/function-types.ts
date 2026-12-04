import type { LiteralRule, LiteralTypes, PredicateRule, ValidationResult } from './types.js';

/**
 * A function rule
 */
export type FunctionRule<T> = (a: T) => ValidationResult<T>;

/**
 * An object schema
 */
export type ObjectRule<T> = { [key in keyof T]: SchemaRule<T[key]> };

/**
 * An array rule
 */
export type ArrayRule<T> = SchemaRule<T>[];

/**
 * A schema rule
 */
export type SchemaRule<T> = LiteralRule<T> | FunctionRule<T> | ObjectRule<T>;

/**
 * Infer the type of a schema rule
 */
export type Infer<T> = T extends LiteralTypes
  ? T
  : T extends Error
    ? { name: string; message: string; stack?: string }
    : T extends PredicateRule<infer P>
      ? never
      : T extends FunctionRule<infer P>
        ? P
        : T extends readonly any[]
          ? { [K in keyof T]: Infer<T[K]> }
          : T extends ObjectRule<infer P>
            ? { [K in keyof P]: Infer<P[K]> }
            : T extends object
              ? { [K in keyof T]: Infer<T[K]> }
              : never;

/**
 * A intersection of schema rule types
 */
export type InferIntersection<T> = T extends [infer First, ...infer Rest]
  ? First extends SchemaRule<infer U>
    ? Rest extends any[]
      ? Infer<U> & InferIntersection<Rest>
      : Infer<U>
    : never
  : unknown;
