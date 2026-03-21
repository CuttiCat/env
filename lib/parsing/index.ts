import { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@moontalk/types"
import { deepCompact, deepMerge } from "@moontalk/objects"
import type { Env } from "../types.js"
import { prepareEnv } from "./prepare-env.js"
import { extractPaths } from "./extract-paths.js"
import { buildObject } from "./build-object.js"

/**
 * Опции для парсинга переменных окружения.
 */
export type ParseEnvOptions = FullyUndefinable<{
  /** Префикс для фильтрации переменных окружения (например, "APP_") */
  envPrefix: string
  /** Удалять ли префикс из ключей переменных окружения после фильтрации */
  removeEnvPrefix: boolean
  /** Базовый объект, который будет объединен с результатом парсинга */
  base: object
}>

/**
 * Парсит переменные окружения в типизированный объект на основе Zod схемы.
 *
 * Массивы примитивов: CSV (`IDS=1,2,3`) или `IDS_0`, `IDS_1` (если есть точные ключи `IDS_<n>`); пустая строка `IDS=` → `[]`.
 * Массивы объектов: `HOSTS_0_NAME`, `HOSTS_1_PORT`, …; пустой `HOSTS=` → `[]` (явная «пустота» как у примитивных массивов).
 *
 * Перед слиянием с `base` объект из env нормализуется через `deepCompact` из `@moontalk/objects`.
 *
 * @throws {z.ZodError} Если данные не соответствуют схеме
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  env: Readonly<Env>,
  { envPrefix = "", removeEnvPrefix = false, base = {} }: DeepReadonly<ParseEnvOptions> = {}
): z.infer<T> {
  const jsonSchema = z.toJSONSchema(schema, { unrepresentable: "any" })
  const effectiveEnv = prepareEnv(env, envPrefix, removeEnvPrefix)
  const paths = extractPaths(jsonSchema)
  const envObject = buildObject(paths, effectiveEnv)
  const mergedEnvObject = deepMerge([base, deepCompact(envObject)])
  const validatedEnvObject = schema.parse(mergedEnvObject)

  return validatedEnvObject
}
