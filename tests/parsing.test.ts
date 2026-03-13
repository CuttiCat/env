import { test } from "node:test"
import assert from "node:assert"
import { z } from "zod"
import { parseEnv } from "@/parsing.js"

test("parseEnv parses simple flat object", () => {
  const schema = z.object({
    host: z.string(),
    port: z.number(),
  })

  const env = {
    HOST: "localhost",
    PORT: "5432",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.host, "localhost")
  assert.strictEqual(result.port, 5432)
})

test("parseEnv parses nested object", () => {
  const schema = z.object({
    db: z.object({
      host: z.string(),
      port: z.number(),
    }),
  })

  const env = {
    DB_HOST: "localhost",
    DB_PORT: "5432",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.db.host, "localhost")
  assert.strictEqual(result.db.port, 5432)
})

test("parseEnv filters by prefix", () => {
  // Когда removeEnvPrefix: false, ключи остаются с префиксом APP_
  // Но схема ожидает ключи без префикса, поэтому нужно использовать removeEnvPrefix: true
  // или изменить схему. Проверяем, что фильтрация работает правильно
  const schema = z.object({
    host: z.string(),
    port: z.number(),
  })

  const env = {
    APP_HOST: "localhost",
    APP_PORT: "5432",
    OTHER_VAR: "value",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "APP_",
    removeEnvPrefix: true, // Удаляем префикс, чтобы ключи соответствовали схеме
  })

  assert.strictEqual(result.host, "localhost")
  assert.strictEqual(result.port, 5432)
})

test("parseEnv removes prefix from keys", () => {
  const schema = z.object({
    host: z.string(),
    port: z.number(),
  })

  const env = {
    APP_HOST: "localhost",
    APP_PORT: "5432",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "APP_",
    removeEnvPrefix: true,
  })

  assert.strictEqual(result.host, "localhost")
  assert.strictEqual(result.port, 5432)
})

test("parseEnv converts boolean values", () => {
  const schema = z.object({
    debug: z.boolean(),
    enabled: z.boolean(),
  })

  const env = {
    DEBUG: "true",
    ENABLED: "false",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.debug, true)
  assert.strictEqual(result.enabled, false)
})

test("parseEnv converts number values", () => {
  const schema = z.object({
    port: z.number(),
    timeout: z.number(),
    negative: z.number(),
  })

  const env = {
    PORT: "5432",
    TIMEOUT: "5000",
    NEGATIVE: "-10",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.port, 5432)
  assert.strictEqual(result.timeout, 5000)
  assert.strictEqual(result.negative, -10)
})

test("parseEnv merges with base object", () => {
  const schema = z.object({
    host: z.string(),
    port: z.number(),
    debug: z.boolean(),
  })

  const env = {
    HOST: "localhost",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
    base: {
      port: 5432,
      debug: false,
    },
  })

  assert.strictEqual(result.host, "localhost")
  assert.strictEqual(result.port, 5432)
  assert.strictEqual(result.debug, false)
})

test("parseEnv handles optional fields", () => {
  const schema = z.object({
    required: z.string(),
    optional: z.string().optional(),
  })

  const env = {
    REQUIRED: "value",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.required, "value")
  assert.strictEqual(result.optional, undefined)
})

test("parseEnv handles deep nested objects", () => {
  const schema = z.object({
    services: z.object({
      auth: z.object({
        url: z.string(),
        timeout: z.number(),
      }),
      payment: z.object({
        url: z.string(),
      }),
    }),
  })

  const env = {
    SERVICES_AUTH_URL: "https://auth.example.com",
    SERVICES_AUTH_TIMEOUT: "5000",
    SERVICES_PAYMENT_URL: "https://payment.example.com",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.services.auth.url, "https://auth.example.com")
  assert.strictEqual(result.services.auth.timeout, 5000)
  assert.strictEqual(result.services.payment.url, "https://payment.example.com")
})

test("parseEnv validates schema and throws on invalid data", () => {
  const schema = z.object({
    port: z.number().min(1).max(65535),
  })

  const env = {
    PORT: "70000",
  }

  assert.throws(() => {
    parseEnv(schema, env, {
      envPrefix: "",
      removeEnvPrefix: false,
    })
  }, z.ZodError)
})

test("parseEnv handles case-insensitive boolean conversion", () => {
  const schema = z.object({
    enabled: z.boolean(),
  })

  const env1 = {
    ENABLED: "TRUE",
  }

  const env2 = {
    ENABLED: "True",
  }

  const env3 = {
    ENABLED: "FALSE",
  }

  const result1 = parseEnv(schema, env1, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  const result2 = parseEnv(schema, env2, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  const result3 = parseEnv(schema, env3, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result1.enabled, true)
  assert.strictEqual(result2.enabled, true)
  assert.strictEqual(result3.enabled, false)
})

test("parseEnv keeps empty string as string (not 0)", () => {
  const schema = z.object({
    value: z.string(),
  })

  const env = {
    VALUE: "",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.value, "")
})

test("parseEnv handles zero as number", () => {
  const schema = z.object({
    port: z.number(),
  })

  const env = {
    PORT: "0",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.strictEqual(result.port, 0)
})
