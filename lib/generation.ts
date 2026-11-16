import type { DeepReadonly } from "@cutticat/types"
import { isPlainObject } from "@cutticat/objects"
import { escapeLeafStringForEnv } from "./parsing/leaf-value.js"
import { toEnvKey } from "./paths.js"
import type { EnvTemplate } from "./types.js"

/**
 * Converts a value to an environment variable template.
 * Recursively traverses objects and creates a flat structure with SNAKE_CASE keys.
 *
 * - **Primitive** arrays (and other non–plain-object elements) — single array value under one key
 *   (`hosts: ["a","b"]` → `{ HOSTS: ["a","b"] }`), then in `.env` — CSV (see {@link generateEnvContent}).
 * - **Plain-object** arrays — same as reading via {@link parseEnv}: keys `BASE_0_FOO`, `BASE_1_FOO`, …
 *   (matches paths from JSON Schema for `z.array(z.object({...}))`).
 * - Empty array — one key with value `[]` → in file `KEY=` (empty string), which the parser treats as `[]`.
 * - Objects that are not plain (`Date`, `Map`, `Set`, class instances) — one key with the value as is.
 *
 * @param value - Value to convert (may be object, primitive, etc.)
 * @param prefix - Property path for recursion (array of key segments)
 * @returns Environment variable template with SNAKE_CASE keys
 *
 * @example
 * ```typescript
 * const config = { db: { host: "localhost", port: 5432 } }
 * toEnvTemplate(config)
 * // Result: { DB_HOST: "localhost", DB_PORT: 5432 }
 *
 * toEnvTemplate({ hosts: ["h1", "h2"] })
 * // Result: { HOSTS: ["h1", "h2"] }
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

  // Date, Map, Set, and class instances are leaves: generateEnvContent serializes them
  if (!isPlainObject(value)) {
    result[toEnvKey(prefix)] = value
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
 * Generates .env file content from an environment variable template.
 * Converts values to strings and formats them in standard KEY=VALUE format.
 * Keys with `null` are not included in output.
 * **Primitive** arrays in the template are serialized as CSV; in string elements `,` and `\` are escaped as `\,` and `\\`.
 * Strings that would be auto-converted to number/boolean on parse (or lose a leading `\`) are prefixed with `\`
 * so round-trips preserve string type (`"123"` → `\123`, `"true"` → `\true`).
 * Object arrays do not appear in the template (they are expanded by {@link toEnvTemplate} into separate keys).
 *
 * @param env - Environment variable template
 * @param prefix - Prefix for all keys (prepended to each key)
 * @returns String with .env file content (each line in KEY=VALUE format)
 *
 * @example
 * ```typescript
 * const env = { DB_HOST: "localhost", DB_PORT: 5432 }
 * generateEnvContent(env, "APP_")
 * // Result: "APP_DB_HOST=localhost\nAPP_DB_PORT=5432\n"
 * ```
 */
export function generateEnvContent(env: DeepReadonly<EnvTemplate>, prefix: string = ""): string {
  const lines: string[] = []

  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue

    let stringValue: string

    switch (typeof value) {
      case "string":
        stringValue = escapeLeafStringForEnv(value)
        break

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
    if (typeof v !== "string") return String(v)

    return escapeLeafStringForEnv(v).replaceAll("\\", "\\\\").replaceAll(",", "\\,")
  }
}
