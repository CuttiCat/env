import { z } from "zod"
import { deepMerge, mapKeys, mapValues, omitUndefined, pickBy } from "@cutticat/objects"
import type { PropertyPath } from "@cutticat/properties"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { unwrapInput } from "@cutticat/zod-extras"
import { readField } from "./internal/fields.ts"
import { toEnvKey } from "./internal/paths.ts"
import type { Env } from "./types.ts"

/** Options for {@link decodeEnv}. */
export type DecodeEnvOptions = FullyUndefinable<{
  /** Prefix of every variable: with `APP_`, `port` is read from `APP_PORT`. Defaults to none. */
  envPrefix: string
  /** Input to put under the variables, such as a config file. Defaults to an empty object. */
  base: object
}>

/**
 * Decodes environment variables into the object of a schema.
 *
 * The schema tells the name and the type of every variable: `db.port` is read from `DB_PORT`, and
 * `123` is a number for `z.number()` and a string for `z.string()`. A text that does not convert
 * reaches the schema as it is, so the error names the variable.
 *
 * A list is one variable (`IDS=1,2,3`) or one per item (`IDS_0`, `HOSTS_0_NAME`); the numbered ones
 * win, and an empty variable is an empty list. Variables that are not in the schema are ignored.
 * A required object without variables is an empty one, so its defaults apply.
 *
 * @typeParam T - Schema of an object.
 * @param schema - Schema of an object.
 * @param env - Environment variables. Not changed.
 * @param options - Prefix of the variables and the input under them.
 * @returns Output of the schema.
 * @throws {z.ZodError} When the data does not match the schema. The message names the variables.
 *
 * @example
 * ```typescript
 * const schema = z.object({ db: z.object({ host: z.string(), port: z.number() }) })
 *
 * decodeEnv(schema, { DB_HOST: "localhost", DB_PORT: "5432" })
 * // { db: { host: "localhost", port: 5432 } }
 * ```
 */
export function decodeEnv<T extends z.ZodType>(
  schema: T,
  env: Readonly<Env>,
  { envPrefix = "", base = {} }: DeepReadonly<DecodeEnvOptions> = {}
): z.output<T> {
  const prefixed = pickBy(env, key => key.startsWith(envPrefix))
  const variables = mapKeys(prefixed, key => key.slice(envPrefix.length)) as Env
  const fields = readField(schema, [], variables, base) as object | undefined
  const { success, data, error } = z.safeParse(
    schema,
    deepMerge([getRequiredObjects(unwrapInput(schema).schema), base, fields]),
    { error: issue => (issue.input === undefined ? "not set" : undefined) }
  )

  if (success) return data

  const lines = error.issues.map(({ path, message }) =>
    path.length > 0 ? `${envPrefix}${toEnvKey(path as PropertyPath)}: ${message}` : message
  )

  error.message = ["Invalid environment variables", ...lines].join("\n  ")
  // An error of safeParse() has no stack of its own
  Error.captureStackTrace(error, decodeEnv)
  throw error

  // Helpers

  /** Zod does not look inside a missing object, so its fields would get no defaults and no errors. */
  function getRequiredObjects(schema: z.core.$ZodType): object | undefined {
    const { schema: input, preprocessed } = unwrapInput(schema)
    const { def } = input._zod

    if (def.type !== "object" || preprocessed) return undefined
    if (z.safeParse(schema, undefined).success) return undefined

    return omitUndefined(mapValues(def.shape, child => getRequiredObjects(child)))
  }
}
