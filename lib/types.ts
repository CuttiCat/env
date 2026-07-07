import type {
  UnionToIntersection,
  IsPlainObject,
  ToSnakeCase,
  FullyUndefinable,
} from "@cutticat/types"

// Env

/**
 * Environment variables object (`.env`).
 *
 * @template K - Environment variable key type
 *
 * @example
 * ```typescript
 * type Env = {
 *   DB_HOST: string
 *   DB_PORT: string
 * }
 * ```
 */
export type Env<K extends string = string> = FullyUndefinable<Record<K, string>>

// Env Templates

/**
 * Environment variable template.
 * Represents an object where keys are environment variable names
 * and values are their typed values.
 *
 * @template K - Environment variable key type
 */
export type EnvTemplate<K extends string = string> = Partial<Record<K, unknown>>

/**
 * Converts an environment variable template to a type where all values are strings or undefined.
 * Used for typing environment variables that are always strings.
 *
 * @template T - Environment variable template
 */
export type EnvTemplateToEnv<T extends EnvTemplate> = Env<Extract<keyof T, string>>

// Objects to Env

/**
 * Converts an object to an environment variable type.
 * All nested objects are converted to environment variables with underscore prefixes.
 *
 * @template T - Object type to convert
 *
 * @example
 * ```typescript
 * type Config = { db: { host: string; port: number } }
 * type Env = ObjectToEnv<Config>
 * // Env = { DB_HOST?: string; DB_PORT?: string }
 * ```
 */
export type ObjectToEnv<T extends Record<string, unknown>> = EnvTemplateToEnv<
  Partial<ObjectToEnvTemplate<T>>
>

/**
 * Converts an object to an environment variable template.
 * Recursively converts nested objects into a flat structure with SNAKE_CASE keys.
 *
 * @template T - Object type to convert
 */
export type ObjectToEnvTemplate<T extends Record<string, unknown>> = UnionToIntersection<
  EnvEntry<T>
>

type EnvEntry<T, Prefix extends string = "", IsOpt extends boolean = false> = {
  [K in keyof T & string]-?: IsPlainObject<NonNullable<T[K]>> extends true
    ? EnvEntry<
        NonNullable<T[K]>,
        JoinPath<Prefix, K>,
        IsOpt extends true ? true : undefined extends T[K] ? true : null extends T[K] ? true : false
      >
    : {
        [P in JoinPath<Prefix, K>]: IsOpt extends true ? T[K] | undefined | null : T[K]
      }
}[keyof T & string]

type JoinPath<Prefix extends string, K extends string> = Prefix extends ""
  ? Uppercase<ToSnakeCase<K>>
  : `${Prefix}_${Uppercase<ToSnakeCase<K>>}`
