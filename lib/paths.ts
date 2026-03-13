import { toSnakeCase, toUpperCase } from "@moontalk/text"

/**
 * Преобразует путь из массива строк в ключ переменной окружения.
 * Каждый элемент пути преобразуется в SNAKE_CASE и объединяется через подчеркивание.
 *
 * @param path - Массив строк, представляющий путь к свойству (например, ["db", "host"])
 * @returns Ключ переменной окружения в формате SNAKE_CASE (например, "DB_HOST")
 *
 * @example
 * ```typescript
 * toEnvKey(["db", "host"]) // "DB_HOST"
 * toEnvKey(["api", "timeout", "seconds"]) // "API_TIMEOUT_SECONDS"
 * ```
 */
export function toEnvKey(path: readonly string[]): string {
  return path.map(s => toUpperCase(toSnakeCase(s))).join("_")
}
