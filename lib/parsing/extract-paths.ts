import { z } from "zod"
import type { DeepReadonly } from "@cutticat/types"

// Types

/** Символ для обозначения индекса в массиве. */
export const ListIndexSymbol = Symbol("list-index")

/** Путь к свойству. */
export type Path = (string | typeof ListIndexSymbol)[]

// Constants

/** Типы, которые считаем листьями. */
const leafTypes = new Set([
  "string",
  "number",
  "bigint",
  "boolean",
  "date",
  "symbol",
  "undefined",
  "null",
  "void",
  "never",
  "unknown",
  "any",
  "literal",
  "enum",
  "nativeEnum",
  "custom",
  "transform",
])

// Functions

/**
 * Извлекает пути к листьям из Zod 4 схемы (без `z.toJSONSchema`), чтобы не терять структуру из-за `pipe` / `transform`.
 *
 * Для `z.array` перед схемой элемента в путь добавляется `ListIndexSymbol`.
 * У `object` в результат попадают только пути из рекурсии по полям; пустая рекурсия не добавляет путь к самому объекту.
 *
 * @param schema - корневая Zod-схема (обычно `z.object(...)`)
 * @param currentPath - префикс пути для рекурсии
 */
export function extractPaths(schema: z.ZodType, currentPath: Readonly<Path> = []): Path[] {
  const paths: Path[] = []
  const base = peelWrappers(schema)

  if (base instanceof z.ZodObject) {
    for (const [key, propSchema] of Object.entries(base.shape)) {
      const newPath = [...currentPath, key]
      const subPaths = extractPaths(propSchema, newPath)

      if (subPaths.length > 0) paths.push(...subPaths)
    }

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodArray) {
    const element = base.element as z.ZodType

    if (element == null) {
      paths.push([...currentPath])
      return dedupePaths(paths)
    }

    paths.push(...extractPaths(element, [...currentPath, ListIndexSymbol]))

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodUnion) {
    for (const option of base.options as z.ZodType[])
      if (option != null) paths.push(...extractPaths(option, currentPath))

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodIntersection) {
    const left = base.def.left as z.ZodType
    const right = base.def.right as z.ZodType

    if (left != null) paths.push(...extractPaths(left, currentPath))
    if (right != null) paths.push(...extractPaths(right, currentPath))

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodLazy) {
    const getter = base.def.getter as () => z.ZodType

    if (typeof getter === "function") paths.push(...extractPaths(getter(), currentPath))
    else paths.push([...currentPath])

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodRecord) {
    const valueSchema = base.def.valueType as z.ZodType

    if (valueSchema != null) {
      paths.push(...extractPaths(valueSchema, [...currentPath, ListIndexSymbol]))
    } else {
      paths.push([...currentPath])
    }

    return dedupePaths(paths)
  }

  if (base instanceof z.ZodTuple) {
    const items = (base.def.items ?? []) as z.ZodType[]

    for (let i = 0; i < items.length; i++) {
      const item = items[i]
      if (item != null) paths.push(...extractPaths(item, [...currentPath, String(i)]))
    }

    const rest = base.def.rest as z.ZodType

    if (rest != null) paths.push(...extractPaths(rest, [...currentPath, ListIndexSymbol]))

    return dedupePaths(paths)
  }

  if (leafTypes.has(base.def.type)) {
    paths.push([...currentPath])
    return dedupePaths(paths)
  }

  /* set, map и прочее — в env не разворачиваем, считаем листом */
  paths.push([...currentPath])

  return dedupePaths(paths)
}

/** Убирает дубликаты путей. */
function dedupePaths(paths: DeepReadonly<Path[]>): Path[] {
  const seen = new Set<string>()
  const out: Path[] = []

  for (const path of paths) {
    const key = path.map(s => (typeof s === "string" ? s : "\0ListIndexSymbol")).join("\0")

    if (seen.has(key)) continue

    seen.add(key)
    out.push([...path])
  }

  return out
}

/**
 * Снимает обёртки Zod 4 до «структурного» узла.
 * Для `pipe`: по умолчанию идём в `in` (вход parse), кроме `z.preprocess`, где `in` — `transform` без формы — тогда `out`.
 */
function peelWrappers(schema: z.ZodType): z.ZodType {
  let current = schema

  while (true) {
    if (
      current instanceof z.ZodOptional ||
      current instanceof z.ZodNullable ||
      current instanceof z.ZodDefault ||
      current instanceof z.ZodPrefault ||
      current instanceof z.ZodReadonly ||
      current instanceof z.ZodCatch ||
      current instanceof z.ZodNonOptional
    ) {
      current = current.def.innerType as z.ZodType
      continue
    }

    if (current instanceof z.ZodPipe) {
      current = current.def.in as z.ZodType
      continue
    }

    return current
  }
}
