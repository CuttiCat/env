import type { PropertyPath } from "@cutticat/properties"
import { toSnakeCase, toUpperCase } from "@cutticat/text"

/**
 * Converts a path from an array of strings and numbers to an environment variable key.
 * String elements are converted to SNAKE_CASE and joined with underscores.
 * Numeric elements are converted to strings and joined with underscores.
 *
 * @param path - Array of strings and numbers representing a property path (e.g. ["db", "host"])
 * @returns Environment variable key in SNAKE_CASE format (e.g. "DB_HOST")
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
