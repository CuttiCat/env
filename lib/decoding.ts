import type { z } from "zod"
import { deepMerge, mapKeys, pickBy } from "@cutticat/objects"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { readField } from "./internal/fields.ts"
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
 * reaches the schema as it is, so the error names the field.
 *
 * A list is one variable (`IDS=1,2,3`) or one per item (`IDS_0`, `HOSTS_0_NAME`); the numbered ones
 * win, and an empty variable is an empty list. Variables that are not in the schema are ignored.
 *
 * @typeParam T - Schema of an object.
 * @param schema - Schema of an object.
 * @param env - Environment variables. Not changed.
 * @param options - Prefix of the variables and the input under them.
 * @returns Output of the schema.
 * @throws {z.ZodError} When the data does not match the schema.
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
  const input = readField(schema, [], variables, base)

  return schema.parse(deepMerge([base, input as object | undefined]))
}
