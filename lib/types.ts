import type {
  UnionToIntersection,
  IsPlainObject,
  ToSnakeCase,
  FullyUndefinable,
} from "@moontalk/types"

// Env

/**
 * Объект с переменными окружения (`.env`).
 *
 * @template K - Тип ключей переменных окружения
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
 * Шаблон переменных окружения.
 * Представляет объект, где ключи - это имена переменных окружения,
 * а значения - их типизированные значения.
 *
 * @template K - Тип ключей переменных окружения
 */
export type EnvTemplate<K extends string = string> = Partial<Record<K, unknown>>

/**
 * Преобразует шаблон переменных окружения в тип, где все значения являются строками или undefined.
 * Используется для типизации переменных окружения, которые всегда являются строками.
 *
 * @template T - Шаблон переменных окружения
 */
export type EnvTemplateToEnv<T extends EnvTemplate> = Env<Extract<keyof T, string>>

// Objects to Env

/**
 * Преобразует объект в тип переменных окружения.
 * Все вложенные объекты преобразуются в переменные окружения с префиксами через подчеркивание.
 *
 * @template T - Тип объекта для преобразования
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
 * Преобразует объект в шаблон переменных окружения.
 * Рекурсивно преобразует вложенные объекты в плоскую структуру с ключами в формате SNAKE_CASE.
 *
 * @template T - Тип объекта для преобразования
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
