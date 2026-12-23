import dotenv from "dotenv"
import type { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { decodeEnv } from "./decoding.ts"
import type { Env } from "./types.ts"

/** Options for {@link loadObjectFromEnv}. */
export type LoadObjectFromEnvOptions = FullyUndefinable<{
  /** Environment variables. The `.env` file adds the missing ones here. Defaults to `process.env`. */
  env: Env
  /** Prefix of every variable: with `APP_`, `port` is read from `APP_PORT`. Defaults to none. */
  envPrefix: string
  /** Do not read a `.env` file. Defaults to `false`. */
  skipDotenvLoading: boolean
  /** Path of the `.env` file. Defaults to `.env`. */
  dotenvPath: string
  /** Encoding of the `.env` file. Defaults to `utf-8`. */
  dotenvEncoding: BufferEncoding
  /** Input to put under the variables, such as a config file. Defaults to an empty object. */
  base: object
}>

/** Readonly version of {@link LoadObjectFromEnvOptions}; `env` is changed, so it stays mutable. */
export type ReadonlyLoadObjectFromEnvOptions = Omit<DeepReadonly<LoadObjectFromEnvOptions>, "env"> &
  Pick<LoadObjectFromEnvOptions, "env">

/**
 * Loads an object of a schema from `process.env` and a `.env` file, see {@link decodeEnv}. A variable
 * that is already set wins over the file; a missing file is not an error.
 *
 * @typeParam ObjectType - Output of the schema.
 * @param schema - Schema of an object.
 * @param options - Where to read from, and the input under the variables.
 * @returns Output of the schema.
 * @throws {z.ZodError} When the data does not match the schema.
 *
 * @example
 * ```typescript
 * const schema = z.object({ db: z.object({ host: z.string(), port: z.number() }) })
 *
 * const config = loadObjectFromEnv(schema, { envPrefix: "APP_", dotenvPath: ".env.local" })
 * ```
 */
export function loadObjectFromEnv<ObjectType extends object>(
  schema: z.ZodType<ObjectType>,
  {
    env = process.env,
    envPrefix = "",
    skipDotenvLoading = false,
    dotenvPath = ".env",
    dotenvEncoding = "utf-8",
    base = {},
  }: ReadonlyLoadObjectFromEnvOptions = {}
): ObjectType {
  if (!skipDotenvLoading) {
    dotenv.config({
      path: dotenvPath,
      encoding: dotenvEncoding,
      processEnv: env,
      quiet: true,
    })
  }

  return decodeEnv(schema, env, {
    envPrefix,
    base,
  })
}
