import { z } from "zod"
import { deepEqual, isPlainObject, mapKeys } from "@cutticat/objects"
import type { FullyUndefinable } from "@cutticat/types"
import { unwrapInput } from "@cutticat/zod-extras"
import { writeField } from "./internal/fields.ts"
import { decodeEnv } from "./decoding.ts"

/** Options for {@link encodeEnv}. */
export type EncodeEnvOptions = FullyUndefinable<{
  /** Prefix of every variable, such as `APP_`. Defaults to none. */
  envPrefix: string
}>

/**
 * Encodes an object into environment variables, the reverse of `decodeEnv`. Values go through
 * `z.encode()`, so a codec writes what it reads: `"20MB"`, not `20971520`.
 *
 * A list is one variable, `TAGS=a,b`. Items that do not fit there, such as objects and empty
 * strings, get a variable each: `HOSTS_0_NAME`. `null` and `undefined` give no variable, as env has
 * no text for them.
 *
 * The result is read back before it is returned, so nothing gets lost in silence: `decodeEnv` gives
 * the same object, only `null` may become `undefined`.
 *
 * @typeParam T - Schema of the object.
 * @param schema - Schema of the object.
 * @param value - Output of the schema, such as the result of `decodeEnv`. Not changed.
 * @param options - Prefix of the variables.
 * @returns Variables in the order of the schema.
 * @throws {z.ZodError} When the value does not match the schema.
 * @throws {TypeError} When a field has a one-way `.transform()` or `z.preprocess()`, or a value
 * that env cannot hold, such as a function or a key the schema does not name. The message names the
 * field.
 *
 * @example
 * ```typescript
 * const schema = z.object({ db: z.object({ host: z.string(), port: z.number() }) })
 *
 * encodeEnv(schema, { db: { host: "localhost", port: 5432 } })
 * // { DB_HOST: "localhost", DB_PORT: "5432" }
 * ```
 */
export function encodeEnv<T extends z.ZodType>(
  schema: T,
  value: z.output<T>,
  { envPrefix = "" }: Readonly<EncodeEnvOptions> = {}
): Record<string, string> {
  // Encode

  const input = encodeValue()
  const env = writeField(schema, input, [])

  // Read back

  const lostField = findLostField()

  if (lostField !== undefined) {
    throw new TypeError(`${describe(lostField)} has a value that env cannot hold`)
  }

  return mapKeys(env, key => `${envPrefix}${key}`)

  // Helpers

  function encodeValue(): unknown {
    try {
      return z.encode(schema, value)
    } catch (error) {
      if (!(error instanceof z.core.$ZodEncodeError)) throw error

      throw new TypeError(
        `${describe(findOneWayField(schema, value))} cannot be encoded: it has a one-way ` +
          "transform. Replace .transform() or z.preprocess() with z.codec()",
        { cause: error }
      )
    }
  }

  /** The error of Zod does not tell the field. */
  function findOneWayField(schema: z.core.$ZodType, value: unknown): string[] {
    const { def } = unwrapInput(schema).schema._zod
    if (def.type !== "object" || !isPlainObject(value)) return []

    for (const [key, child] of Object.entries(def.shape)) {
      const childValue = value[key]

      try {
        z.safeEncode(child, childValue)
      } catch {
        return [key, ...findOneWayField(child, childValue)]
      }
    }

    return []
  }

  /** Compares encoded values: an output may be an instance of a class, equal only to itself. */
  function findLostField(): PropertyKey[] | undefined {
    try {
      return findDifference(input, z.encode(schema, decodeEnv(schema, env)))
    } catch (error) {
      if (error instanceof z.ZodError) return error.issues[0]?.path ?? []
      throw error
    }
  }

  function describe(path: readonly PropertyKey[]): string {
    return path.length === 0 ? "The schema" : `Field "${path.map(String).join(".")}"`
  }
}

/** Finds the path of the first value that differs, `undefined` when all are equal. */
function findDifference(a: unknown, b: unknown): string[] | undefined {
  if (deepEqual(a, b, { nullAsUndefined: true, missingKeyAsUndefined: true })) return undefined
  if (!isPlainObject(a) || !isPlainObject(b)) return []

  for (const key of Object.keys({ ...a, ...b })) {
    const path = findDifference(a[key], b[key])
    if (path !== undefined) return [key, ...path]
  }

  return []
}
