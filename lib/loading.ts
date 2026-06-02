import dotenv, { type DotenvPopulateInput } from "dotenv"
import type { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { parseEnv } from "./parsing/index.js"
import type { Env } from "./types.js"

/**
 * Опции для загрузки объекта из переменных окружения.
 *
 * @template ObjectType - Тип загружаемого объекта
 */
export type LoadObjectFromEnvOptions = FullyUndefinable<{
  /** Объект с переменными окружения (по умолчанию process.env) */
  env: Env
  /** Префикс для фильтрации переменных окружения */
  envPrefix: string
  /** Пропустить ли загрузку из .env файла */
  skipDotenvLoading: boolean
  /** Путь к .env файлу */
  dotenvPath: string
  /** Кодировка .env файла */
  dotenvEncoding: BufferEncoding
  /** Базовый объект, который будет объединен с результатом парсинга */
  base: object
}>

/**
 * Тип опций для загрузки объекта из переменных окружения с readonly полями (кроме env).
 *
 * @template ObjectType - Тип загружаемого объекта
 */
export type ReadonlyLoadObjectFromEnvOptions = Omit<DeepReadonly<LoadObjectFromEnvOptions>, "env"> &
  Pick<LoadObjectFromEnvOptions, "env">

/**
 * Загружает и парсит объект из переменных окружения.
 * Опционально загружает переменные из .env файла, затем парсит их через Zod схему.
 *
 * @template ObjectType - Тип загружаемого объекта
 * @param schema - Zod схема для валидации и типизации результата
 * @param options - Опции загрузки (все поля опциональны)
 * @returns Валидированный и типизированный объект согласно схеме
 *
 * @throws {z.ZodError} Если данные не соответствуют схеме
 *
 * @example
 * ```typescript
 * const schema = z.object({
 *   db: z.object({
 *     host: z.string(),
 *     port: z.number()
 *   })
 * })
 *
 * const config = loadObjectFromEnv(schema, {
 *   envPrefix: "APP_",
 *   dotenvPath: ".env.local"
 * })
 * ```
 */
export function loadObjectFromEnv<ObjectType extends object>(
  schema: z.ZodType<ObjectType>,
  {
    env = process.env,
    envPrefix = "",
    skipDotenvLoading = false,
    dotenvPath = ".env",
    dotenvEncoding = "utf-8",
    base = {},
  }: ReadonlyLoadObjectFromEnvOptions = {}
): ObjectType {
  if (!skipDotenvLoading)
    dotenv.config({
      path: dotenvPath,
      encoding: dotenvEncoding,
      processEnv: env as DotenvPopulateInput,
      quiet: true,
    })

  return parseEnv(schema, env, {
    removeEnvPrefix: true,
    envPrefix,
    base,
  })
}
