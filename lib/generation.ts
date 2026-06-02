import type { DeepReadonly } from "@cutticat/types"
import { isPlainObject } from "@cutticat/objects"
import { toEnvKey } from "./paths.js"
import type { EnvTemplate } from "./types.js"

/**
 * Преобразует значение в шаблон переменных окружения.
 * Рекурсивно обходит объекты и создает плоскую структуру с ключами в формате SNAKE_CASE.
 *
 * - Массив **примитивов** (и прочих не–plain-object элементов) — одно значение-массив под одним ключом
 *   (`hosts: ["a","b"]` → `{ HOSTS: ["a","b"] }`), далее в `.env` — CSV (см. {@link generateEnvContent}).
 * - Массив **plain-объектов** — как при чтении через {@link parseEnv}: ключи `BASE_0_FOO`, `BASE_1_FOO`, …
 *   (совпадает с путями из JSON Schema для `z.array(z.object({...}))`).
 * - Пустой массив — один ключ со значением `[]` → в файле `KEY=` (пустая строка), что парсер трактует как `[]`.
 *
 * @param value - Значение для преобразования (может быть объектом, примитивом и т.д.)
 * @param prefix - Путь к свойству для рекурсии (массив сегментов ключа)
 * @returns Шаблон переменных окружения с ключами в формате SNAKE_CASE
 *
 * @example
 * ```typescript
 * const config = { db: { host: "localhost", port: 5432 } }
 * toEnvTemplate(config)
 * // Результат: { DB_HOST: "localhost", DB_PORT: 5432 }
 *
 * toEnvTemplate({ hosts: ["h1", "h2"] })
 * // Результат: { HOSTS: ["h1", "h2"] }
 *
 * toEnvTemplate({ items: [{ title: "A", href: "/a" }] })
 * // { ITEMS_0_TITLE: "A", ITEMS_0_HREF: "/a" }
 * ```
 */
export function toEnvTemplate(value: unknown, prefix: readonly string[] = []): EnvTemplate {
  const result: EnvTemplate = {}

  if (value == null || typeof value !== "object") {
    const envKey = toEnvKey(prefix)
    result[envKey] = value
    return result
  }

  if (Array.isArray(value)) {
    if (value.length > 0 && value.every(item => isPlainObject(item))) {
      for (let i = 0; i < value.length; i++)
        Object.assign(result, toEnvTemplate(value[i], [...prefix, String(i)]))

      return result
    }

    const envKey = toEnvKey(prefix)
    result[envKey] = value
    return result
  }

  for (const [key, subValue] of Object.entries(value)) {
    const newPrefix = [...prefix, key]
    const subResult = toEnvTemplate(subValue, newPrefix)
    Object.assign(result, subResult)
  }

  return result
}

/**
 * Генерирует содержимое .env файла из шаблона переменных окружения.
 * Преобразует значения в строки и форматирует их в стандартном формате KEY=VALUE.
 * Ключи с `null` не включаются в вывод.
 * Массивы **примитивов** в шаблоне сериализуются в CSV; в строковых элементах `,` и `\` экранируются как `\,` и `\\`.
 * Массивы объектов в шаблоне не встречаются (их разворачивает {@link toEnvTemplate} в отдельные ключи).
 *
 * @param env - Шаблон переменных окружения
 * @param prefix - Префикс для всех ключей (добавляется к каждому ключу)
 * @returns Строка с содержимым .env файла (каждая строка в формате KEY=VALUE)
 *
 * @example
 * ```typescript
 * const env = { DB_HOST: "localhost", DB_PORT: 5432 }
 * generateEnvContent(env, "APP_")
 * // Результат: "APP_DB_HOST=localhost\nAPP_DB_PORT=5432\n"
 * ```
 */
export function generateEnvContent(env: DeepReadonly<EnvTemplate>, prefix: string = ""): string {
  const lines: string[] = []

  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue

    let stringValue: string

    switch (typeof value) {
      case "string":
      case "number":
      case "bigint":
      case "boolean":
      case "symbol":
        stringValue = value.toString()
        break

      case "object":
        if (value === null) {
          continue
        }

        if (Array.isArray(value)) {
          stringValue = value.map(escapeEnvCsvArrayElement).join(",")
          break
        }

        if (value instanceof Date) {
          stringValue = value.toISOString()
          break
        }

        if (value instanceof Set) {
          stringValue = Array.from(value).map(escapeEnvCsvArrayElement).join(",")
          break
        }

        if (value instanceof Map) {
          stringValue = Array.from(value.entries())
            .map(
              ([mapKey, mapValue]) =>
                `${escapeEnvCsvArrayElement(mapKey)}=${escapeEnvCsvArrayElement(mapValue)}`
            )
            .join(",")
          break
        }

        stringValue = JSON.stringify(value)

        break

      default:
        continue
    }

    lines.push(`${prefix}${key}=${stringValue}`)
  }

  return `${lines.join("\n")}\n`

  function escapeEnvCsvArrayElement(v: unknown): string {
    return typeof v === "string" ? v.replaceAll("\\", "\\\\").replaceAll(",", "\\,") : String(v)
  }
}
