import assert from "node:assert/strict"
import { test } from "node:test"
import dotenv from "dotenv"
import { z } from "zod"
import { decodeEnv } from "#/decoding.ts"
import { encodeEnv } from "#/encoding.ts"
import { stringifyEnv } from "#/files.ts"

const SizeSchema = z.codec(z.string().regex(/^\d+KB$/), z.number(), {
  decode: text => Number.parseInt(text, 10) * 1024,
  encode: bytes => `${bytes / 1024}KB`,
})

test("encodeEnv names variables by the path and follows the order of the schema", () => {
  const schema = z.object({
    dbHost: z.string(),
    api: z.object({ port: z.number(), debug: z.boolean() }),
  })
  const env = encodeEnv(schema, { api: { debug: false, port: 80 }, dbHost: "localhost" })

  assert.deepStrictEqual(Object.entries(env), [
    ["DB_HOST", "localhost"],
    ["API_PORT", "80"],
    ["API_DEBUG", "false"],
  ])
})

test("encodeEnv adds envPrefix", () => {
  const schema = z.object({ port: z.number() })

  assert.deepStrictEqual(encodeEnv(schema, { port: 80 }, { envPrefix: "APP_" }), { APP_PORT: "80" })
})

test("encodeEnv writes what a codec reads", () => {
  assert.deepStrictEqual(encodeEnv(z.object({ size: SizeSchema }), { size: 2048 }), { SIZE: "2KB" })
})

test("encodeEnv leaves strings as they are", () => {
  const schema = z.object({ code: z.string(), path: z.string() })

  assert.deepStrictEqual(encodeEnv(schema, { code: "123", path: "C:\\temp" }), {
    CODE: "123",
    PATH: "C:\\temp",
  })
})

test("encodeEnv gives no variable for null and undefined", () => {
  const schema = z.object({ a: z.string().nullish(), b: z.string().optional() })

  assert.deepStrictEqual(encodeEnv(schema, { a: null, b: undefined }), {})
})

test("encodeEnv writes a list to one variable when its items fit", () => {
  const schema = z.object({ tags: z.array(z.string()), hosts: z.array(z.string()) })

  assert.deepStrictEqual(encodeEnv(schema, { tags: ["a,b", "c\\"], hosts: [] }), {
    TAGS: "a\\,b,c\\\\",
    HOSTS: "",
  })
})

test("encodeEnv writes a variable per item when one variable cannot hold them", () => {
  const schema = z.object({
    tags: z.array(z.string()),
    hosts: z.array(z.object({ name: z.string() })),
  })

  assert.deepStrictEqual(encodeEnv(schema, { tags: ["", " a"], hosts: [{ name: "x" }] }), {
    TAGS_0: "",
    TAGS_1: " a",
    HOSTS_0_NAME: "x",
  })
})

test("encodeEnv names the field with a one-way transform", () => {
  const schema = z.object({
    ok: z.string(),
    phone: z.object({
      country: z.preprocess(value => String(value).toUpperCase(), z.string()).default("AM"),
    }),
  })

  assert.throws(() => encodeEnv(schema, { ok: "a", phone: { country: "AM" } }), {
    name: "TypeError",
    message: /"phone\.country" cannot be encoded/,
  })
})

test("encodeEnv throws ZodError for a value that does not match the schema", () => {
  assert.throws(() => encodeEnv(z.object({ port: z.number().max(10) }), { port: 11 }), z.ZodError)
})

test("encodeEnv names the field whose value has no text", () => {
  const list = z.object({ list: z.array(z.number().nullable()) })
  const record = z.object({ map: z.record(z.string(), z.object({ a: z.string() })) })
  const custom = z.object({ call: z.custom<() => void>() })

  assert.throws(() => encodeEnv(list, { list: [1, null] }), /TypeError: Field "list"/)
  assert.throws(() => encodeEnv(record, { map: { x: { a: "" } } }), /TypeError: Field "map"/)
  assert.throws(() => encodeEnv(custom, { call: () => {} }), /TypeError: Field "call"/)
})

test("encodeEnv throws for a value decodeEnv would read back different", () => {
  const cases: [z.ZodType, unknown, string][] = [
    [z.looseObject({ a: z.string() }), { a: "1", b: "2" }, "x.b"],
    [z.string().nullable(), null, "x"],
    [z.string().nullable().default("a"), null, "x"],
    [z.union([z.number(), z.string()]), "80", "x"],
    [z.any(), 5, "x"],
  ]

  for (const [field, value, path] of cases) {
    assert.throws(() => encodeEnv(z.object({ x: field }), { x: value }), {
      name: "TypeError",
      message: `Field "${path}" has a value that env cannot hold`,
    })
  }
})

test("encodeEnv throws when two fields share a variable and differ", () => {
  const schema = z.object({ db: z.object({ host: z.string() }), dbHost: z.string() })

  assert.throws(() => encodeEnv(schema, { db: { host: "a" }, dbHost: "b" }), /Field "db\.host"/)
  assert.deepStrictEqual(encodeEnv(schema, { db: { host: "a" }, dbHost: "a" }), { DB_HOST: "a" })
})

test("encodeEnv compares encoded values, so an output may be a class instance", () => {
  const UrlSchema = z.codec(z.string(), z.instanceof(URL), {
    decode: text => new URL(text),
    encode: url => url.href,
  })

  assert.deepStrictEqual(encodeEnv(z.object({ url: UrlSchema }), { url: new URL("http://a.b") }), {
    URL: "http://a.b/",
  })
})

test("encodeEnv keeps the gaps of a tuple", () => {
  const schema = z.object({ point: z.tuple([z.number(), z.string().optional(), z.number()]) })

  assert.deepStrictEqual(encodeEnv(schema, { point: [1, undefined, 2] }), {
    POINT_0: "1",
    POINT_2: "2",
  })
})

test("encodeEnv output survives a .env file and decodeEnv", () => {
  const schema = z.object({
    text: z.array(z.string()),
    password: z.string(),
    key: z.string(),
    number: z.number(),
    big: z.bigint(),
    flag: z.boolean(),
    date: z.date(),
    size: SizeSchema,
    level: z.literal([1, 2]),
    choice: z.enum(["1", "true"]),
    list: z.array(z.string()),
    matrix: z.array(z.array(z.number())),
    set: z.set(z.string()),
    map: z.map(z.number(), z.string()),
    record: z.record(z.string(), z.array(z.string())),
    tuple: z.tuple([z.number(), z.string()], z.boolean()),
    hosts: z.array(z.object({ name: z.string(), ports: z.array(z.number()) })),
    store: z.discriminatedUnion("type", [
      z.object({ type: z.literal("file"), id: z.string() }),
      z.object({ type: z.literal("db"), id: z.number() }),
    ]),
    port: z.union([z.number(), z.literal("auto")]),
    both: z.intersection(z.object({ a: z.string() }), z.object({ b: z.number() })),
    missing: z.string().optional(),
  })
  const value: z.output<typeof schema> = {
    text: ["", " x ", "a\nb"],
    password: "123 # it's",
    key: "-----BEGIN KEY-----\nabc=\n-----END KEY-----\n",
    number: -1.5e-7,
    big: 12345678901234567890n,
    flag: false,
    date: new Date("2026-01-02T03:04:05.678Z"),
    size: 1024,
    level: 2,
    choice: "true",
    list: ["001", "a,b", "\\", "\\,", "x=y", "\\="],
    matrix: [[1, 2], [], [3]],
    set: new Set(["true", "b"]),
    map: new Map([
      [1, "a=b,c"],
      [2, ""],
    ]),
    record: { "k=1,\\": ["a,b", "c"], empty: [] },
    tuple: [1, "", true],
    hosts: [
      { name: "a", ports: [1, 2] },
      { name: "", ports: [] },
    ],
    store: { type: "db", id: 1 },
    port: "auto",
    both: { a: "1", b: 1 },
  }

  const content = stringifyEnv(encodeEnv(schema, value))

  assert.deepStrictEqual(decodeEnv(schema, dotenv.parse(content)), value)
})

test("encodeEnv and decodeEnv take the same envPrefix", () => {
  const schema = z.object({ db: z.object({ port: z.number() }) })
  const env = encodeEnv(schema, { db: { port: 5432 } }, { envPrefix: "APP_" })

  assert.deepStrictEqual(env, { APP_DB_PORT: "5432" })
  assert.deepStrictEqual(decodeEnv(schema, env, { envPrefix: "APP_" }), { db: { port: 5432 } })
})

test("encodeEnv takes the output of a schema, where defaults are filled", () => {
  const schema = z.object({ port: z.number().default(80), size: SizeSchema })

  assert.deepStrictEqual(encodeEnv(schema, { port: 80, size: 1024 }), { PORT: "80", SIZE: "1KB" })
  // @ts-expect-error - `port` has a default, so the output always has it
  assert.throws(() => encodeEnv(schema, { size: 1024 }), z.ZodError)
})
