import type { z } from "zod"
import type { FullyUndefinable } from "@cutticat/types"
import { unwrapInput } from "@cutticat/zod-extras"
import { toEnvKey } from "./internal/paths.ts"

/** Options for {@link getEnvKeys}. */
export type GetEnvKeysOptions = FullyUndefinable<{
  /** Prefix of every variable, such as `APP_`. Defaults to none. */
  envPrefix: string
}>

/**
 * Lists the environment variables of a schema, for a check of `.env.example` or for docs.
 *
 * A list is one variable, `HOSTS`: names with numbers, such as `HOSTS_0_NAME`, depend on the data.
 *
 * @param schema - Schema of an object.
 * @param options - Prefix of the variables.
 * @returns Names in the order of the schema, without repeats.
 * @throws {TypeError} When an object contains itself outside a list: its names have no end.
 *
 * @example
 * ```typescript
 * getEnvKeys(z.object({ db: z.object({ host: z.string(), port: z.number() }) }))
 * // ["DB_HOST", "DB_PORT"]
 * ```
 */
export function getEnvKeys(
  schema: z.ZodType,
  { envPrefix = "" }: Readonly<GetEnvKeysOptions> = {}
): string[] {
  const keys = new Set<string>()
  collect(schema, [], [])

  return [...keys]

  // Helpers

  function collect(
    schema: z.core.$ZodType,
    path: readonly string[],
    parents: readonly z.core.$ZodType[]
  ): void {
    const { schema: input } = unwrapInput(schema)
    const { def } = input._zod

    if (parents.includes(input)) {
      throw new TypeError(`Field "${path.join(".")}" contains itself, so its variables have no end`)
    }

    const nested = [...parents, input]

    switch (def.type) {
      case "object":
        for (const [key, child] of Object.entries(def.shape)) collect(child, [...path, key], nested)
        break

      case "union":
        for (const option of def.options) collect(option, path, nested)
        break

      case "intersection":
        collect(def.left, path, nested)
        collect(def.right, path, nested)
        break

      default:
        keys.add(`${envPrefix}${toEnvKey(path)}`)
    }
  }
}
