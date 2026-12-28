import assert from "node:assert/strict"
import { test } from "node:test"
import { z } from "zod"
import { getEnvKeys } from "#/keys.ts"

test("getEnvKeys lists fields in the order of the schema, whatever wraps them", () => {
  const schema = z.object({
    db: z.object({ maxSize: z.number().optional(), host: z.string() }).prefault({ host: "a" }),
    country: z.preprocess(value => value, z.string()).default("AM"),
    size: z.string().transform(Number),
  })

  assert.deepStrictEqual(getEnvKeys(schema), ["DB_MAX_SIZE", "DB_HOST", "COUNTRY", "SIZE"])
})

test("getEnvKeys lists a list as one variable", () => {
  const schema = z.object({
    hosts: z.array(z.object({ name: z.string() })),
    ids: z.set(z.number()),
  })

  assert.deepStrictEqual(getEnvKeys(schema), ["HOSTS", "IDS"])
})

test("getEnvKeys lists every variant of a union once", () => {
  const schema = z.object({
    store: z.discriminatedUnion("type", [
      z.object({ type: z.literal("file"), path: z.string() }),
      z.object({ type: z.literal("db"), url: z.string() }),
    ]),
    both: z.intersection(z.object({ a: z.string() }), z.object({ b: z.string() })),
  })

  assert.deepStrictEqual(getEnvKeys(schema), [
    "STORE_TYPE",
    "STORE_PATH",
    "STORE_URL",
    "BOTH_A",
    "BOTH_B",
  ])
})

test("getEnvKeys adds envPrefix", () => {
  assert.deepStrictEqual(getEnvKeys(z.object({ port: z.number() }), { envPrefix: "APP_" }), [
    "APP_PORT",
  ])
})

test("getEnvKeys throws for an object that contains itself", () => {
  const NodeSchema = z.object({
    name: z.string(),
    get next() {
      return NodeSchema.optional()
    },
  })

  assert.throws(() => getEnvKeys(z.object({ node: NodeSchema })), /TypeError: Field "node\.next"/)

  const LazySchema: z.ZodType = z.lazy(() =>
    z.object({ name: z.string(), next: LazySchema.optional() })
  )

  assert.throws(() => getEnvKeys(LazySchema), /TypeError: Field "next"/)
})

test("getEnvKeys takes an object that contains itself in a list", () => {
  const MenuSchema = z.object({
    title: z.string(),
    get items() {
      return z.array(MenuSchema)
    },
  })

  assert.deepStrictEqual(getEnvKeys(MenuSchema), ["TITLE", "ITEMS"])
  assert.deepStrictEqual(getEnvKeys(z.object({ extra: z.json() })), ["EXTRA"])
})

test("getEnvKeys takes one schema in several fields", () => {
  const DbSchema = z.object({ host: z.string() })

  assert.deepStrictEqual(getEnvKeys(z.object({ main: DbSchema, replica: DbSchema })), [
    "MAIN_HOST",
    "REPLICA_HOST",
  ])
})
