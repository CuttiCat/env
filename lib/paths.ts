import type { PropertyPath } from "@moontalk/properties"
import { toSnakeCase, toUpperCase } from "@moontalk/text"

/**
 * Преобразует путь из массива строк и чисел в ключ переменной окружения.
 * Строковые элементы преобразуются в SNAKE_CASE и объединяются через подчеркивание.
 * Числовые элементы преобразуются в строки и объединяются через подчеркивание.
 *
 * @param path - Массив строк и чисел, представляющий путь к свойству (например, ["db", "host"])
 * @returns Ключ переменной окружения в формате SNAKE_CASE (например, "DB_HOST")
 *
 * @example
 * ```typescript
 * toEnvKey(["db", "host"]) // "DB_HOST"
 * toEnvKey(["api", "timeout", "seconds"]) // "API_TIMEOUT_SECONDS"
 * toEnvKey(["api", "hosts", 10]) // "API_HOSTS_10"
 * ```
 */
export function toEnvKey(path: Readonly<PropertyPath>): string {
  return path.map(s => (typeof s === "string" ? toUpperCase(toSnakeCase(s)) : String(s))).join("_")
}
