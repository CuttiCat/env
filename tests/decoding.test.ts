import assert from "node:assert/strict"
import { test } from "node:test"
import { z } from "zod"
import type { AssertEqual } from "@cutticat/types"
import { decodeEnv } from "#/decoding.ts"

test("decodeEnv finds the variables of nested objects by the path", () => {
  const schema = z.object({
    host: z.string(),
    services: z.object({ auth: z.object({ timeoutMs: z.number() }), url: z.string() }),
  })
  const env = { HOST: "a", SERVICES_AUTH_TIMEOUT_MS: "5000", SERVICES_URL: "b", OTHER: "c" }

  assert.deepStrictEqual(decodeEnv(schema, env), {
    host: "a",
    services: { auth: { timeoutMs: 5000 }, url: "b" },
  })
})

test("decodeEnv reads only the variables with envPrefix, without it in the names", () => {
  const schema = z.object({
    host: z.string(),
    port: z.number().optional(),
    ids: z.array(z.number()),
  })
  const env = { APP_HOST: "a", HOST: "b", OLD_PORT: "80", APP_IDS_0: "1", APP_IDS_1: "2" }

  assert.deepStrictEqual(decodeEnv(schema, env, { envPrefix: "APP_" }), { host: "a", ids: [1, 2] })
})

// The format of texts is tested in @cutticat/zod-extras
test("decodeEnv converts a text by the type of the schema", () => {
  const schema = z.object({
    password: z.string(),
    port: z.number(),
    debug: z.boolean(),
    tags: z.array(z.string()),
    limits: z.record(z.string(), z.number()),
  })
  const env = { PASSWORD: "123456", PORT: "80", DEBUG: "true", TAGS: "a\\,b, 1", LIMITS: "read=10" }

  assert.deepStrictEqual(decodeEnv(schema, env), {
    password: "123456",
    port: 80,
    debug: true,
    tags: ["a,b", "1"],
    limits: { read: 10 },
  })
})

test("decodeEnv puts the variables over base", () => {
  const schema = z.object({
    db: z.object({ host: z.string(), port: z.number(), user: z.string().optional() }),
    tags: z.array(z.string()).optional(),
  })
  const base = { db: { host: "a", port: 1, user: "b" }, tags: ["c", "d"] }

  assert.deepStrictEqual(decodeEnv(schema, {}, { base }), base)
  assert.deepStrictEqual(decodeEnv(schema, { DB_PORT: "2", TAGS: "e" }, { base }), {
    db: { host: "a", port: 2, user: "b" },
    tags: ["e"],
  })

  const nullable = z.object({ db: z.object({ host: z.string() }).nullable() })
  assert.deepStrictEqual(decodeEnv(nullable, {}, { base: { db: null } }), { db: null })
})

test("decodeEnv leaves a missing variable to the schema", () => {
  const schema = z.object({
    db: z.object({ host: z.string().default("a"), port: z.number().default(1) }),
    cache: z.object({ url: z.string() }).optional(),
  })
  const env = { DB_HOST: "b", CACHE_SIZE: "not in the schema" }

  assert.deepStrictEqual(decodeEnv(schema, env), { db: { host: "b", port: 1 } })
})

test("decodeEnv rejects an empty text for numbers, booleans and dates, defaults included", () => {
  for (const field of [z.number().default(1), z.boolean().default(true), z.date().optional()])
    assert.throws(() => decodeEnv(z.object({ value: field }), { VALUE: "" }), z.ZodError)
})

test("decodeEnv names the missing and the invalid variables", () => {
  const schema = z.object({
    port: z.number(),
    github: z.object({ appId: z.string(), app: z.object({ key: z.string() }) }),
  })

  assert.throws(
    () => decodeEnv(schema, { APP_PORT: "abc" }, { envPrefix: "APP_" }),
    (error: unknown) => {
      assert.ok(error instanceof z.ZodError)
      assert.strictEqual(
        error.message,
        "Invalid environment variables\n" +
          "  APP_PORT: Invalid input: expected number, received string\n" +
          "  APP_GITHUB_APP_ID: not set\n" +
          "  APP_GITHUB_APP_KEY: not set"
      )
      assert.match(error.stack ?? "", /APP_GITHUB_APP_ID: not set.*decoding\.test\.ts/s)
      assert.deepStrictEqual(
        error.issues.map(({ path }) => path.join(".")),
        ["port", "github.appId", "github.app.key"]
      )
      return true
    }
  )
})

test("decodeEnv keeps the messages of the schema", () => {
  const schema = z
    .object({ host: z.string("Set the host"), port: z.number().optional() })
    .refine(() => false, { message: "Set a port or a socket", when: () => true })

  assert.throws(() => decodeEnv(schema, {}, { envPrefix: "APP_" }), {
    message: "Invalid environment variables\n  APP_HOST: Set the host\n  Set a port or a socket",
  })
})

test("decodeEnv applies the defaults inside an object without variables", () => {
  const db = z.object({
    port: z.number().default(1),
    pool: z.object({ max: z.number().default(2) }),
  })

  const schema = z.object({ db })
  const expected = { db: { port: 1, pool: { max: 2 } } }

  assert.deepStrictEqual(decodeEnv(schema, {}), expected)
  assert.deepStrictEqual(decodeEnv(schema.optional(), {}), expected)
})

test("decodeEnv leaves an object without variables to its own default", () => {
  const db = z.object({ port: z.number().optional() })
  const schema = z.object({
    a: db.default({ port: 1 }),
    b: db.prefault({ port: 2 }),
    c: db.optional(),
    d: z.union([db, z.object({ url: z.string() })]).optional(),
  })

  assert.deepStrictEqual(decodeEnv(schema, {}), { a: { port: 1 }, b: { port: 2 } })
})

test("decodeEnv gives codecs and preprocessing the text as written", () => {
  const parseJson = (text: unknown) => JSON.parse(z.string().parse(text))
  const schema = z.object({
    size: z.codec(z.string(), z.number(), { decode: Number, encode: String }),
    list: z.preprocess(parseJson, z.array(z.number())),
    db: z.preprocess(parseJson, z.object({ port: z.number() })),
  })

  assert.deepStrictEqual(decodeEnv(schema, { SIZE: "42", LIST: "[1,2]", DB: '{"port":1}' }), {
    size: 42,
    list: [1, 2],
    db: { port: 1 },
  })
})

test("decodeEnv takes the first variant of a union that fits", () => {
  const schema = z.object({
    port: z.union([z.number(), z.literal("auto")]).optional(),
    text: z.union([z.string(), z.number()]),
  })

  assert.deepStrictEqual(decodeEnv(schema, { PORT: "80", TEXT: "80" }), { port: 80, text: "80" })
  assert.strictEqual(decodeEnv(schema, { PORT: "auto", TEXT: "" }).port, "auto")
  assert.throws(() => decodeEnv(schema, { PORT: "none", TEXT: "" }), z.ZodError)
})

test("decodeEnv reads an object by the variant its discriminator names", () => {
  const schema = z.object({
    store: z.discriminatedUnion("type", [
      z.object({ type: z.literal("file"), id: z.string() }),
      z.object({ type: z.literal("db"), id: z.number() }),
    ]),
  })

  assert.deepStrictEqual(decodeEnv(schema, { STORE_TYPE: "file", STORE_ID: "1" }).store, {
    type: "file",
    id: "1",
  })
  assert.deepStrictEqual(decodeEnv(schema, { STORE_TYPE: "db", STORE_ID: "1" }).store, {
    type: "db",
    id: 1,
  })
})

test("decodeEnv converts by the variant of a union that base names", () => {
  const schema = z.object({
    store: z.discriminatedUnion("type", [
      z.object({ type: z.literal("file"), id: z.string() }),
      z.object({ type: z.literal("db"), id: z.number() }),
    ]),
  })

  assert.deepStrictEqual(
    decodeEnv(schema, { STORE_ID: "1" }, { base: { store: { type: "db" } } }).store,
    { type: "db", id: 1 }
  )
})

test("decodeEnv shows a strict variant of a union the fields of the others", () => {
  const schema = z.object({
    server: z.union([
      z.strictObject({ host: z.string() }),
      z.strictObject({ host: z.string(), port: z.number() }),
    ]),
  })

  assert.deepStrictEqual(decodeEnv(schema, { SERVER_HOST: "a", SERVER_PORT: "1" }).server, {
    host: "a",
    port: 1,
  })
})

test("decodeEnv reads z.json() as text", () => {
  assert.strictEqual(decodeEnv(z.object({ data: z.json() }), { DATA: "[1]" }).data, "[1]")
})

test("decodeEnv reads both sides of an intersection", () => {
  const schema = z.object({
    db: z.intersection(z.object({ host: z.string() }), z.object({ port: z.number() })),
  })

  assert.deepStrictEqual(decodeEnv(schema, { DB_HOST: "a", DB_PORT: "1" }).db, {
    host: "a",
    port: 1,
  })
})

test("decodeEnv reads a list of objects from numbered variables", () => {
  const schema = z.object({ hosts: z.array(z.object({ name: z.string(), port: z.number() })) })
  const env = { HOSTS_0_NAME: "a", HOSTS_0_PORT: "1", HOSTS_1_NAME: "b", HOSTS_1_PORT: "2" }

  assert.deepStrictEqual(decodeEnv(schema, env).hosts, [
    { name: "a", port: 1 },
    { name: "b", port: 2 },
  ])
  assert.deepStrictEqual(decodeEnv(schema, { HOSTS: "" }).hosts, [])
})

test("decodeEnv prefers numbered variables of a list to a single one", () => {
  const schema = z.object({ list: z.set(z.string()) })

  assert.deepStrictEqual(
    decodeEnv(schema, { LIST: "a,b", LIST_0: "c,d", LIST_1: "e" }).list,
    new Set(["c,d", "e"])
  )
  // Belongs to no item: a string has no fields
  assert.deepStrictEqual(
    decodeEnv(schema, { LIST: "a,b", LIST_0_NAME: "c" }).list,
    new Set(["a", "b"])
  )
})

test("decodeEnv reads an object whose keys are numbers", () => {
  const schema = z.object({ hosts: z.object({ "0": z.string(), "1": z.string() }) })

  assert.deepStrictEqual(decodeEnv(schema, { HOSTS_0: "a", HOSTS_1: "b" }).hosts, {
    "0": "a",
    "1": "b",
  })
})

test("decodeEnv keeps the positions of a tuple", () => {
  const schema = z.object({ point: z.tuple([z.number(), z.string().optional(), z.number()]) })

  assert.deepStrictEqual(decodeEnv(schema, { POINT: "1,a,2" }).point, [1, "a", 2])
  assert.deepStrictEqual(decodeEnv(schema, { POINT_0: "1", POINT_2: "2" }).point[2], 2)
})

test("decodeEnv orders indexed items by number", () => {
  const schema = z.object({ hosts: z.array(z.object({ name: z.string() })) })
  const env = { HOSTS_10_NAME: "c", HOSTS_2_NAME: "b", HOSTS_0_NAME: "a" }

  assert.deepStrictEqual(
    decodeEnv(schema, env).hosts.map(({ name }) => name),
    ["a", "b", "c"]
  )
})

test("decodeEnv reads indexes with leading zeros", () => {
  const schema = z.object({ ids: z.array(z.number()).optional() })

  assert.deepStrictEqual(decodeEnv(schema, { IDS_01: "2", IDS_00: "1" }).ids, [1, 2])
})

test("decodeEnv reads a recursive schema as deep as the variables go", () => {
  const NodeSchema = z.object({
    name: z.string(),
    get next() {
      return NodeSchema.optional()
    },
  })

  assert.deepStrictEqual(decodeEnv(NodeSchema, { NAME: "a", NEXT_NAME: "b" }), {
    name: "a",
    next: { name: "b" },
  })
})

const typedConfig = decodeEnv(
  z.object({
    port: z.number().default(80),
    size: z.codec(z.string(), z.number(), { decode: Number, encode: String }),
  }),
  { SIZE: "1" }
)

export type DecodeEnvCases = [AssertEqual<typeof typedConfig, { port: number; size: number }>]
