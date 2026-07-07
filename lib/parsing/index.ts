import type { z } from "zod"
import type { DeepReadonly, FullyUndefinable } from "@cutticat/types"
import { deepCompact, deepMerge } from "@cutticat/objects"
import type { Env } from "../types.js"
import { prepareEnv } from "./prepare-env.js"
import { extractPaths } from "./extract-paths.js"
import { buildObject } from "./build-object.js"

/**
 * Options for parsing environment variables.
 */
export type ParseEnvOptions = FullyUndefinable<{
  /** Prefix for filtering environment variables (e.g. "APP_") */
  envPrefix: string
  /** Whether to remove the prefix from environment variable keys after filtering */
  removeEnvPrefix: boolean
  /** Base object to merge with parsing result */
  base: object
}>

/**
 * Parses environment variables into a typed object based on a Zod schema.
 *
 * Primitive arrays: CSV (`IDS=1,2,3`) or `IDS_0`, `IDS_1` (if exact keys `IDS_<n>` exist); empty string `IDS=` → `[]`.
 * Object arrays: `HOSTS_0_NAME`, `HOSTS_1_PORT`, …; empty `HOSTS=` → `[]` (explicit emptiness like primitive arrays).
 *
 * Before merging with `base`, the env object is normalized via `deepCompact` from `@cutticat/objects`.
 *
 * @throws {z.ZodError} If data does not match the schema
 */
export function parseEnv<T extends z.ZodType>(
  schema: T,
  env: Readonly<Env>,
  { envPrefix = "", removeEnvPrefix = false, base = {} }: DeepReadonly<ParseEnvOptions> = {}
): z.infer<T> {
  const effectiveEnv = prepareEnv(env, envPrefix, removeEnvPrefix)
  const paths = extractPaths(schema)
  const envObject = buildObject(paths, effectiveEnv)
  const mergedEnvObject = deepMerge([base, deepCompact(envObject)])
  const validatedEnvObject = schema.parse(mergedEnvObject)

  return validatedEnvObject
}
