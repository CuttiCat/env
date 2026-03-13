import _ from "lodash"
import { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@moontalk/types"
import { toEnvKey } from "./paths.js"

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
 * Автоматически преобразует строковые значения в числа и булевы значения где возможно.
 * Поддерживает вложенные объекты через преобразование ключей в формат SNAKE_CASE.
 *
 * @template T - Тип Zod схемы
 * @param schema - Zod схема для валидации и типизации результата
 * @param env - Объект с переменными окружения (обычно process.env)
 * @param options - Опции парсинга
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
 * const config = parseEnv(schema, process.env, {
 *   envPrefix: "APP_",
 *   removeEnvPrefix: true
 * })
 * // Если process.env содержит APP_DB_HOST="localhost" и APP_DB_PORT="5432"
 * // Результат: { db: { host: "localhost", port: 5432 } }
 * ```
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  env: Readonly<Record<string, string | undefined>>,
  { envPrefix, removeEnvPrefix, base }: DeepReadonly<ParseEnvOptions> = {}
): z.infer<T> {
  const jsonSchema = z.toJSONSchema(schema, { unrepresentable: "any" })
  const paths = extractPropertyPaths(jsonSchema)
  const effectiveEnv = prepareEnv(env, envPrefix ?? "", removeEnvPrefix ?? false)
  const envVars = collectEnvVariables(paths, effectiveEnv)
  const envObject = buildObjectFromEnvVars(paths, envVars)
  const mergedEnvObject = _.merge(base ?? {}, envObject)
  const validatedEnvObject = schema.parse(mergedEnvObject)

  return validatedEnvObject
}

/**
 * Извлекает пути к свойствам из JSON Schema.
 * Рекурсивно обходит схему и собирает все пути к конечным свойствам.
 *
 * @param jsonSchema - JSON Schema объект (полученный из Zod схемы)
 * @param currentPath - Текущий путь в схеме (используется для рекурсии)
 * @returns Массив путей к свойствам, где каждый путь представлен массивом строк
 *
 * @example
 * ```typescript
 * // Для схемы { type: "object", properties: { db: { type: "object", properties: { host: {} } } } }
 * // Вернет: [["db", "host"]]
 * ```
 */
function extractPropertyPaths(
  jsonSchema: Record<string, unknown>,
  currentPath: string[] = []
): string[][] {
  const paths: string[][] = []

  if (Array.isArray(jsonSchema.anyOf)) {
    for (const option of jsonSchema.anyOf as unknown[]) {
      if (option == null) continue
      if (typeof option !== "object") continue
      if ("type" in option && option.type === "null") continue

      const newPaths = extractPropertyPaths(option as Record<string, unknown>, currentPath)

      paths.push(...newPaths)
    }

    return paths
  }

  if (
    jsonSchema.type === "object" &&
    typeof jsonSchema.properties === "object" &&
    jsonSchema.properties != null
  ) {
    const properties = jsonSchema.properties

    for (const [key, property] of Object.entries(properties)) {
      const newPath = [...currentPath, key]
      const propertyPaths = extractPropertyPaths(property, newPath)

      if (propertyPaths.length > 0) paths.push(...propertyPaths)
      else paths.push(newPath)
    }
  }

  return paths
}

/**
 * Подготавливает объект переменных окружения для парсинга.
 * Фильтрует переменные по префиксу и опционально удаляет префикс из ключей.
 *
 * @param env - Исходный объект переменных окружения
 * @param envPrefix - Префикс для фильтрации переменных
 * @param removeEnvPrefix - Удалять ли префикс из ключей после фильтрации
 * @returns Отфильтрованный и обработанный объект переменных окружения
 *
 * @example
 * ```typescript
 * const env = { APP_DB_HOST: "localhost", OTHER_VAR: "value" }
 * prepareEnv(env, "APP_", true)
 * // Результат: { DB_HOST: "localhost" }
 * ```
 */
function prepareEnv(
  env: Readonly<Record<string, string | undefined>>,
  envPrefix: string,
  removeEnvPrefix: boolean
): Record<string, string | undefined> {
  if (envPrefix.length === 0) return env

  const filteredEnv = _.pickBy(env, (_, key) => key.startsWith(envPrefix))

  if (!removeEnvPrefix) return filteredEnv

  const mappedEnv = _.mapKeys(filteredEnv, (_, key) => key.slice(envPrefix.length))

  return mappedEnv
}

/**
 * Собирает значения переменных окружения для указанных путей.
 * Преобразует пути в ключи переменных окружения и извлекает соответствующие значения.
 *
 * @param paths - Массив путей к свойствам
 * @param env - Объект переменных окружения
 * @returns Объект с ключами переменных окружения и их значениями
 */
function collectEnvVariables(
  paths: string[][],
  env: Readonly<Record<string, string | undefined>>
): Record<string, string | undefined> {
  const envVars: Record<string, string | undefined> = {}

  for (const path of paths) {
    const envKey = toEnvKey(path)
    envVars[envKey] = env[envKey]
  }

  return envVars
}

/**
 * Строит объект из переменных окружения на основе путей к свойствам.
 * Рекурсивно создает вложенную структуру объектов согласно путям.
 *
 * @param paths - Массив путей к свойствам
 * @param envVars - Объект с переменными окружения (ключ -> значение)
 * @returns Построенный объект с вложенной структурой
 *
 * @example
 * ```typescript
 * const paths = [["db", "host"], ["db", "port"]]
 * const envVars = { DB_HOST: "localhost", DB_PORT: "5432" }
 * buildObjectFromEnvVars(paths, envVars)
 * // Результат: { db: { host: "localhost", port: 5432 } }
 * ```
 */
function buildObjectFromEnvVars(
  paths: string[][],
  envVars: Record<string, string | undefined>
): Record<string, unknown> {
  const result: Record<string, unknown> = {}

  for (const path of paths) {
    const envKey = toEnvKey(path)
    const value = envVars[envKey]

    if (value === undefined) continue

    let current: Record<string, unknown> = result

    for (let i = 0; i < path.length - 1; i++) {
      const key = path[i]

      if (!key) continue
      if (!(key in current)) current[key] = {}

      current = current[key] as Record<string, unknown>
    }

    const finalKey = path[path.length - 1]

    if (finalKey) current[finalKey] = convertStringValue(value)
  }

  return result
}

/**
 * Преобразует строковое значение переменной окружения в соответствующий тип.
 * Автоматически определяет числа и булевы значения (без учёта регистра).
 * Пустая строка возвращается как есть. Префикс `\` принудительно трактует значение как строку.
 *
 * @param value - Строковое значение переменной окружения
 * @returns Преобразованное значение (string, number или boolean)
 *
 * @example
 * ```typescript
 * convertStringValue("123") // 123 (number)
 * convertStringValue("true") // true (boolean)
 * convertStringValue("false") // false (boolean)
 * convertStringValue("hello") // "hello" (string)
 * convertStringValue("") // "" (string, не 0)
 * convertStringValue("\\true") // "true" (string — экранирование отключает авто-конвертацию)
 * ```
 */
function convertStringValue(value: string): string | number | boolean {
  /* Пустая строка возвращается как есть. */
  if (value === "") return ""

  /* Если строка начинается с \, то она является экранированной и возвращается как есть. */
  const normalizedValue = value.toLowerCase().trim()
  if (normalizedValue.startsWith("\\")) return value.slice(1)

  /* Если строка является булевым значением, то возвращается соответствующее булево значение. */
  if (normalizedValue === "true") return true
  if (normalizedValue === "false") return false

  const num = Number(value)

  /* Если строка является числом, то возвращается соответствующее число. */
  if (!Number.isNaN(num)) return num

  /* Если строка не является числом, то возвращается как есть. */
  return value
}
