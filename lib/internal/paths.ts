import type { PropertyPath } from "@cutticat/properties"
import { toSnakeCase, toUpperCase } from "@cutticat/text"

/**
 * Gives the name of the environment variable for a path: `["db", "host"]` is `DB_HOST`.
 *
 * @param path - Keys and indexes down to the property.
 * @returns The segments in SNAKE_CASE, joined with underscores.
 *
 * @example
 * ```typescript
 * toEnvKey(["api", "requestTimeout"]) // "API_REQUEST_TIMEOUT"
 * toEnvKey(["api", "hosts", 10]) // "API_HOSTS_10"
 * ```
 */
export function toEnvKey(path: Readonly<PropertyPath>): string {
  return path.map(segment => toUpperCase(toSnakeCase(String(segment)))).join("_")
}
