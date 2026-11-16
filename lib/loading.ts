import dotenv, { type DotenvPopulateInput } from "dotenv"
import type { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { parseEnv } from "./parsing/index.ts"
import type { Env } from "./types.ts"

/**
 * Options for loading an object from environment variables.
 *
 * @template ObjectType - Type of the loaded object
 */
export type LoadObjectFromEnvOptions = FullyUndefinable<{
  /** Environment variables object (defaults to process.env) */
  env: Env
  /** Prefix for filtering environment variables */
  envPrefix: string
  /** Whether to skip loading from .env file */
  skipDotenvLoading: boolean
  /** Path to .env file */
  dotenvPath: string
  /** .env file encoding */
  dotenvEncoding: BufferEncoding
  /** Base object to merge with parsing result */
  base: object
}>

/**
 * Options type for loading an object from environment variables with readonly fields (except env).
 *
 * @template ObjectType - Type of the loaded object
 */
export type ReadonlyLoadObjectFromEnvOptions = Omit<DeepReadonly<LoadObjectFromEnvOptions>, "env"> &
  Pick<LoadObjectFromEnvOptions, "env">

/**
 * Loads and parses an object from environment variables.
 * Optionally loads variables from a .env file, then parses them through a Zod schema.
 *
 * @template ObjectType - Type of the loaded object
 * @param schema - Zod schema for validation and result typing
 * @param options - Loading options (all fields optional)
 * @returns Validated and typed object according to the schema
 *
 * @throws {z.ZodError} If data does not match the schema
 *
 * @example
 * ```typescript
 * const schema = z.object({
 *   db: z.object({
 *     host: z.string(),
 *     port: z.number()
 *   })
 * })
 *
 * const config = loadObjectFromEnv(schema, {
 *   envPrefix: "APP_",
 *   dotenvPath: ".env.local"
 * })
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
  if (!skipDotenvLoading)
    dotenv.config({
      path: dotenvPath,
      encoding: dotenvEncoding,
      processEnv: env as DotenvPopulateInput,
      quiet: true,
    })

  return parseEnv(schema, env, {
    removeEnvPrefix: true,
    envPrefix,
    base,
  })
}
