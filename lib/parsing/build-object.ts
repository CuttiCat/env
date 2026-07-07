import type { DeepReadonly } from "@cutticat/types"
import { deepMerge, pickBy } from "@cutticat/objects"
import type { PropertyPath } from "@cutticat/properties"
import type { Env } from "../types.js"
import { toEnvKey } from "../paths.js"
import { ListIndexSymbol, type Path } from "./extract-paths.js"

/**
 * Builds an object from environment variables using paths from {@link extractPaths}.
 * Leaf types — see {@link parseLeafValue}; primitive arrays: CSV with `\,` / `\\`, or `BASE_0`, `BASE_1`, …
 */
export function buildObject(
  paths: DeepReadonly<Path[]>,
  envVars: Readonly<Env>
): Record<string, unknown> | unknown[] {
  let result: Record<string, unknown> | unknown[] = {}

  for (const path of paths) {
    const pathObject = buildObjectFromPath([], path, envVars)
    if (pathObject === undefined) continue
    result = deepMerge([result, pathObject], { arrayMergePolicy: "merge" }) as typeof result
  }

  return result
}

function buildObjectFromPath(
  propertyPath: Readonly<PropertyPath>,
  schemaPath: Readonly<Path>,
  envVars: Readonly<Env>
): Record<string, unknown> | unknown[] | undefined {
  if (propertyPath.length > schemaPath.length) return undefined

  const schemaPathSegment = schemaPath[propertyPath.length]

  if (typeof schemaPathSegment === "string") {
    const nextPropertyPath = [...propertyPath, schemaPathSegment]
    const envKey = toEnvKey(nextPropertyPath)

    if (nextPropertyPath.length === schemaPath.length) {
      const envValue = envVars[envKey]

      if (envValue === undefined) return undefined

      const parsedEnvValue = parseLeafValue(envValue)

      return {
        [schemaPathSegment]: parsedEnvValue,
      }
    }

    const child = buildObjectFromPath(nextPropertyPath, schemaPath, envVars)
    if (child === undefined) return undefined

    return {
      [schemaPathSegment]: child,
    }
  } else if (schemaPathSegment === ListIndexSymbol) {
    if (propertyPath.length + 1 === schemaPath.length) {
      const baseKey = toEnvKey(propertyPath)
      const exactIndexedRe = new RegExp(`^${escapeRegExp(baseKey)}_(\\d+)$`)
      const hasPrimitiveIndexedKeys = Object.keys(envVars).some(k => exactIndexedRe.test(k))

      if (hasPrimitiveIndexedKeys) {
        const indexed: { index: number; value: string }[] = []
        for (const k of Object.keys(envVars)) {
          const m = k.match(exactIndexedRe)
          if (m?.[1] !== undefined && envVars[k] !== undefined) {
            indexed.push({ index: Number.parseInt(m[1], 10), value: envVars[k]! })
          }
        }
        indexed.sort((a, b) => a.index - b.index)
        return indexed.map(({ value }) => parseLeafValue(value.trim()))
      }

      const envValue = envVars[baseKey]
      if (envValue === undefined) return undefined

      return parseCsvArrayString(envValue)
    }

    const prefixEnvKey = toEnvKey(propertyPath)
    const filteredEnvVars = pickBy(envVars, key =>
      new RegExp(`^${escapeRegExp(prefixEnvKey)}_\\d+`).test(key)
    )
    const indices = [
      ...new Set(
        Object.keys(filteredEnvVars).map(key =>
          Number.parseInt(key.slice(prefixEnvKey.length + 1).match(/^\d+/)?.[0] ?? "0", 10)
        )
      ),
    ]

    const mapped = indices.map(index =>
      buildObjectFromPath([...propertyPath, index], schemaPath, envVars)
    )

    return mapped
  }

  throw new Error(`Unknown schema path segment: ${schemaPathSegment}`)
}

function escapeRegExp(s: string): string {
  return s.replace(/[\\^$.*+?()[\]{}|]/g, "\\$&")
}

function parseCsvArrayString(raw: string): unknown[] {
  const trimmed = raw.trim()

  if (trimmed === "") return []

  return trimmed
    .split(/(?<!\\),/)
    .map(s => s.trim())
    .map(s => s.replace(/\\,/g, ",").replace(/\\\\/g, "\\"))
    .filter(s => s !== "")
    .map(s => parseLeafValue(s))
}

function parseLeafValue(raw: string): string | number | boolean {
  if (raw === "") return ""

  const trimmed = raw.trim()

  if (trimmed === "") return ""
  if (trimmed[0] === "\\") return trimmed.slice(1)

  const lower = trimmed.toLowerCase()

  if (lower === "true") return true
  if (lower === "false") return false

  const number = Number(trimmed)

  if (!Number.isNaN(number)) return number

  return raw
}
