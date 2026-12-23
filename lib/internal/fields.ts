import { z } from "zod"
import { deepMerge, isPlainObject, mapValues, omitUndefined } from "@cutticat/objects"
import type { PropertyPath } from "@cutticat/properties"
import { decodeText, encodeText, getItemSchema, unwrapInput } from "@cutticat/zod-extras"
import type { Env } from "../types.ts"
import { toEnvKey } from "./paths.ts"

/**
 * Reads a field and everything inside it from environment variables.
 *
 * @param schema - Schema of the field.
 * @param path - Path of the field: `["db", "host"]`, empty for the root.
 * @param env - Environment variables.
 * @param base - Input that goes under the result: a union may need it to tell its variants apart.
 * @returns Input for the schema, or `undefined` when no variable belongs to the field.
 */
export function readField(
  schema: z.core.$ZodType,
  path: Readonly<PropertyPath>,
  env: Readonly<Env>,
  base?: unknown
): unknown {
  const { schema: input, preprocessed } = unwrapInput(schema)
  const { def } = input._zod
  const text = env[toEnvKey(path)]

  if (preprocessed && text !== undefined) return text

  switch (def.type) {
    case "object": {
      // A recursive schema has no end, the variables do
      if (!hasFields()) return undefined

      const fields = omitUndefined(
        mapValues(def.shape, (child, key) =>
          readField(child, [...path, key], env, getChild(base, key))
        )
      )
      return Object.keys(fields).length > 0 ? fields : undefined
    }

    case "array":
    case "set":
    case "tuple": {
      const items = readItems()
      if (items.length > 0) return def.type === "set" ? new Set(items) : items
      break
    }

    case "union":
      return readVariant(def.options)

    case "intersection":
      return overlay(readField(def.right, path, env, base), readField(def.left, path, env, base))
  }

  return text === undefined ? undefined : decodeText(input, text)

  // Helpers

  function hasFields(): boolean {
    if (path.length === 0) return true

    const prefix = `${toEnvKey(path)}_`
    return Object.keys(env).some(key => key.startsWith(prefix))
  }

  /** Reads `HOSTS_0`, `HOSTS_1_NAME`. Only a tuple keeps the gaps between the numbers. */
  function readItems(): unknown[] {
    const pattern = new RegExp(`^${RegExp.escape(toEnvKey(path))}_(\\d+)`)
    const indexes = new Set(
      Object.keys(env)
        .map(key => pattern.exec(key)?.[1])
        .filter(index => index !== undefined)
    )

    const items: unknown[] = []

    // The index stays a text, so that `HOSTS_01` is found too
    for (const index of [...indexes].sort((a, b) => Number(a) - Number(b))) {
      // The tuple itself reports an item past its end
      const itemSchema = getItemSchema(input, Number(index)) ?? z.unknown()
      const item = readField(itemSchema, [...path, index], env)
      if (item === undefined) continue
      if (def.type === "tuple") items[Number(index)] = item
      else items.push(item)
    }

    return items
  }

  /**
   * Every variant converts the variables by its own types. Each result carries the fields of the
   * other variants as well: a strict variant has to see what it does not take.
   */
  function readVariant(variants: readonly z.core.$ZodType[]): unknown {
    const values = variants.map(variant => readField(variant, path, env, base))
    // From the right, so that the first variant ends up on top
    const all = values.reduceRight(overlay, undefined)

    for (const [index, variant] of variants.entries()) {
      const value = overlay(all, values[index])
      if (z.safeParse(variant, overlay(base, value)).success) return value
    }

    return all
  }
}

/**
 * Writes a field and everything inside it as environment variables for {@link readField}. What env
 * cannot hold is left out or changes its type: the caller has to read the variables back.
 *
 * @param schema - Schema of the field.
 * @param value - Input of the schema.
 * @param path - Path of the field, empty for the root.
 * @returns Variables of the field.
 */
export function writeField(
  schema: z.core.$ZodType,
  value: unknown,
  path: Readonly<PropertyPath>
): Record<string, string> {
  if (value == null) return {}

  const { schema: input } = unwrapInput(schema)
  const { def } = input._zod

  switch (def.type) {
    case "object":
      return Object.assign(
        {},
        ...Object.entries(def.shape).map(([key, child]) =>
          writeField(child, getChild(value, key), [...path, key])
        )
      )

    case "union": {
      const variant = def.options.find(option => z.safeParse(option, value).success)
      return variant === undefined ? {} : writeField(variant, value, path)
    }

    case "intersection":
      return { ...writeField(def.left, value, path), ...writeField(def.right, value, path) }
  }

  const text = encodeText(input, value)
  if (text !== undefined) return { [toEnvKey(path)]: text }
  if (!Array.isArray(value) && !(value instanceof Set)) return {}

  // Items that do not fit into one variable: `HOSTS_0_NAME`, `HOSTS_1_NAME`
  return Object.assign(
    {},
    ...Array.from(value, (item, index) =>
      writeField(getItemSchema(input, index) ?? z.unknown(), item, [...path, index])
    )
  )
}

/** Puts one value over another: objects are merged, anything else is replaced. */
function overlay(under: unknown, over: unknown): unknown {
  if (over === undefined) return under
  return isPlainObject(under) && isPlainObject(over) ? deepMerge([under, over]) : over
}

function getChild(value: unknown, key: string): unknown {
  return isPlainObject(value) ? value[key] : undefined
}
