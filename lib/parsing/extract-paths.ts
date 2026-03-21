import type { z } from "zod"
import type { DeepReadonly } from "@moontalk/types"

/** Символ для обозначения индекса в массиве. */
export const ListIndexSymbol = Symbol("list-index")

/** Путь к свойству. */
export type Path = (string | typeof ListIndexSymbol)[]

/*
 * Извлекает пути к свойствам из JSON Schema.
 * Рекурсивно обходит схему и собирает пути к листьям (скаляры, массивы примитивов, поля внутри элементов массива объектов).
 *
 * Для любого `type: "array"` в путь перед схемой элемента добавляется `ListIndexSymbol` (слот индекса в массиве).
 * Примеры листьев: `["ids", ListIndexSymbol]` (массив чисел/строк и т.д.),
 * `["hosts", ListIndexSymbol, "name"]` (поле объекта в массиве). Реальные индексы `0`, `1`, … подставляются при сборке объекта из env, не здесь.
 *
 * У `object` в результат попадают только пути, которые дала рекурсия по свойствам; при пустом ответе рекурсии путь к полю не добавляется.
 *
 * @param jsonSchema - JSON Schema (например из `z.toJSONSchema`)
 * @param currentPath - префикс пути для рекурсии
 * @returns Список путей: строковые сегменты и при необходимости `ListIndexSymbol`
 */
export function extractPaths(
  jsonSchema: DeepReadonly<z.core.JSONSchema.JSONSchema>,
  currentPath: Readonly<Path> = []
): Path[] {
  const paths: Path[] = []

  if (jsonSchema.anyOf != null)
    for (const option of jsonSchema.anyOf) {
      if (option.type === "null") continue
      paths.push(...extractPaths(option, currentPath))
    }

  if (jsonSchema.type != null)
    switch (jsonSchema.type) {
      case "object":
        if (jsonSchema.properties == null) break

        for (const [key, property] of Object.entries(jsonSchema.properties)) {
          if (typeof property === "boolean") continue

          const newPath = [...currentPath, key]
          const newPaths = extractPaths(property, newPath)

          if (newPaths.length > 0) paths.push(...newPaths)
        }

        break

      case "array": {
        if (jsonSchema.items == null || typeof jsonSchema.items === "boolean") break

        const itemsSchema = getSingleItemsSchema(jsonSchema.items)

        if (itemsSchema == null) {
          paths.push([...currentPath])
          break
        }

        paths.push(...extractPaths(itemsSchema, [...currentPath, ListIndexSymbol]))

        break
      }

      case "string":
      case "number":
      case "boolean":
      case "null":
      case "integer":
        paths.push([...currentPath])
        break
    }

  return dedupePaths(paths)
}

function getSingleItemsSchema(
  items: DeepReadonly<z.core.JSONSchema._JSONSchema | z.core.JSONSchema._JSONSchema[] | undefined>
): DeepReadonly<z.core.JSONSchema.JSONSchema> | undefined {
  if (items === undefined || typeof items === "boolean") return undefined

  if (Array.isArray(items)) {
    const first = items[0]
    if (first === undefined || typeof first === "boolean") return undefined
    return first as DeepReadonly<z.core.JSONSchema.JSONSchema>
  }

  return items as DeepReadonly<z.core.JSONSchema.JSONSchema>
}

function dedupePaths(paths: Path[]): Path[] {
  const seen = new Set<string>()
  const out: Path[] = []

  for (const path of paths) {
    const key = path.map(s => (typeof s === "string" ? s : "\0ListIndexSymbol")).join("\0")

    if (seen.has(key)) continue

    seen.add(key)
    out.push(path)
  }

  return out
}
