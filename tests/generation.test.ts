import { test } from "node:test"
import assert from "node:assert"
import { toEnvTemplate, generateEnvContent } from "#/generation.ts"

test("toEnvTemplate converts simple value", () => {
  const result = toEnvTemplate("value")
  assert.strictEqual(result[""], "value")
})

test("toEnvTemplate converts flat object", () => {
  const result = toEnvTemplate({
    host: "localhost",
    port: 5432,
  })

  assert.strictEqual(result.HOST, "localhost")
  assert.strictEqual(result.PORT, 5432)
})

test("toEnvTemplate converts nested object", () => {
  const result = toEnvTemplate({
    db: {
      host: "localhost",
      port: 5432,
    },
  })

  assert.strictEqual(result.DB_HOST, "localhost")
  assert.strictEqual(result.DB_PORT, 5432)
})

test("toEnvTemplate converts deeply nested object", () => {
  const result = toEnvTemplate({
    services: {
      auth: {
        url: "https://auth.example.com",
        timeout: 5000,
      },
      payment: {
        url: "https://payment.example.com",
      },
    },
  })

  assert.strictEqual(result.SERVICES_AUTH_URL, "https://auth.example.com")
  assert.strictEqual(result.SERVICES_AUTH_TIMEOUT, 5000)
  assert.strictEqual(result.SERVICES_PAYMENT_URL, "https://payment.example.com")
})

test("toEnvTemplate handles null values", () => {
  const result = toEnvTemplate({
    value: null,
  })

  assert.strictEqual(result.VALUE, null)
})

test("toEnvTemplate handles undefined values", () => {
  const result = toEnvTemplate({
    value: undefined,
  })

  assert.strictEqual(result.VALUE, undefined)
})

test("toEnvTemplate handles boolean values", () => {
  const result = toEnvTemplate({
    debug: true,
    enabled: false,
  })

  assert.strictEqual(result.DEBUG, true)
  assert.strictEqual(result.ENABLED, false)
})

test("toEnvTemplate keeps arrays as a single key with array value", () => {
  const result = toEnvTemplate({
    hosts: ["host1", "host2"],
  })

  assert.deepStrictEqual(result.HOSTS, ["host1", "host2"])
  assert.strictEqual(Object.keys(result).length, 1)
})

test("toEnvTemplate expands array of plain objects to indexed keys", () => {
  const result = toEnvTemplate({
    docs: [
      { title: "Privacy", href: "/privacy" },
      { title: "Terms", href: "/terms" },
    ],
  })

  assert.strictEqual(result.DOCS_0_TITLE, "Privacy")
  assert.strictEqual(result.DOCS_0_HREF, "/privacy")
  assert.strictEqual(result.DOCS_1_TITLE, "Terms")
  assert.strictEqual(result.DOCS_1_HREF, "/terms")
  assert.strictEqual(Object.keys(result).length, 4)
})

test("toEnvTemplate empty array stays single key", () => {
  const result = toEnvTemplate({ docs: [] as { title: string }[] })

  assert.deepStrictEqual(result.DOCS, [])
})

test("toEnvTemplate array of numbers stays under one key", () => {
  const result = toEnvTemplate({
    ports: [8080, 8443, 3000],
  })

  assert.deepStrictEqual(result.PORTS, [8080, 8443, 3000])
})

test("toEnvTemplate uses prefix parameter", () => {
  const result = toEnvTemplate("value", ["app"])

  assert.strictEqual(result.APP, "value")
})

test("generateEnvContent generates simple env file", () => {
  const env = {
    HOST: "localhost",
    PORT: 5432,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("HOST=localhost"))
  assert.ok(result.includes("PORT=5432"))
  assert.ok(result.endsWith("\n"))
})

test("generateEnvContent adds prefix to keys", () => {
  const env = {
    HOST: "localhost",
    PORT: 5432,
  }

  const result = generateEnvContent(env, "APP_")

  assert.ok(result.includes("APP_HOST=localhost"))
  assert.ok(result.includes("APP_PORT=5432"))
})

test("generateEnvContent converts boolean to string", () => {
  const env = {
    DEBUG: true,
    ENABLED: false,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("DEBUG=true"))
  assert.ok(result.includes("ENABLED=false"))
})

test("generateEnvContent converts number to string", () => {
  const env = {
    PORT: 5432,
    TIMEOUT: 5000,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("PORT=5432"))
  assert.ok(result.includes("TIMEOUT=5000"))
})

test("generateEnvContent skips undefined values", () => {
  const env = {
    DEFINED: "value",
    UNDEFINED: undefined,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("DEFINED=value"))
  assert.ok(!result.includes("UNDEFINED"))
})

test("generateEnvContent handles array values", () => {
  const env = {
    HOSTS: ["host1", "host2", "host3"],
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("HOSTS=host1,host2,host3"))
})

test("generateEnvContent escapes commas and backslashes in array string elements", () => {
  const env = {
    TAGS: ["a,b", "c\\d"],
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("TAGS=a\\,b,c\\\\d"))
})

test("generateEnvContent escapes numeric-looking strings so parse keeps string type", () => {
  const env = {
    CODE: "123",
    PORT: 123,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("CODE=\\123"))
  assert.ok(result.includes("PORT=123"))
})

test("generateEnvContent escapes boolean-looking strings", () => {
  const env = {
    FLAG: "true",
    ENABLED: true,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("FLAG=\\true"))
  assert.ok(result.includes("ENABLED=true"))
})

test("generateEnvContent escapes strings that start with a backslash", () => {
  const env = {
    PATH: "\\relative",
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("PATH=\\\\relative"))
})

test("generateEnvContent escapes lookalike strings inside CSV arrays", () => {
  const env = {
    TAGS: ["123", "true", "hello"],
  }

  const result = generateEnvContent(env)

  // type-escape (`\123`) then CSV-escape of `\` → `\\123` in the file
  assert.ok(result.includes("TAGS=\\\\123,\\\\true,hello"))
})

test("generateEnvContent handles Date values", () => {
  const date = new Date("2024-01-01T00:00:00Z")
  const env = {
    CREATED_AT: date,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes(`CREATED_AT=${date.toISOString()}`))
})

test("generateEnvContent handles Set values", () => {
  const env = {
    ITEMS: new Set(["item1", "item2"]),
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("ITEMS=item1,item2"))
})

test("generateEnvContent handles Map values", () => {
  const env = {
    MAPPING: new Map([
      ["key1", "value1"],
      ["key2", "value2"],
    ]),
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("MAPPING=key1=value1,key2=value2"))
})

test("generateEnvContent handles complex objects as JSON", () => {
  const env = {
    CONFIG: { nested: { value: "test" } },
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes('CONFIG={"nested":{"value":"test"}}'))
})

test("generateEnvContent generates empty string for empty env", () => {
  const env = {}

  const result = generateEnvContent(env)

  assert.strictEqual(result, "\n")
})

test("generateEnvContent handles symbol values", () => {
  const sym = Symbol("test")
  const env = {
    SYMBOL: sym,
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes(`SYMBOL=${sym.toString()}`))
})

test("generateEnvContent handles bigint values", () => {
  const env = {
    BIG_NUMBER: BigInt("9007199254740991"),
  }

  const result = generateEnvContent(env)

  assert.ok(result.includes("BIG_NUMBER=9007199254740991"))
})

test("toEnvTemplate keeps Date and Set as single values", () => {
  const createdAt = new Date("2026-01-02T03:04:05.000Z")
  const result = toEnvTemplate({ createdAt, tags: new Set(["a", "b"]) })

  assert.strictEqual(result.CREATED_AT, createdAt)
  assert.strictEqual(generateEnvContent(result), "CREATED_AT=2026-01-02T03:04:05.000Z\nTAGS=a,b\n")
})
