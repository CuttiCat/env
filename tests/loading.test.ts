// import assert from "node:assert"
// import { existsSync, unlinkSync, writeFileSync } from "node:fs"
// import { tmpdir } from "node:os"
// import { join } from "node:path"
// import { test } from "node:test"
// import { z } from "zod"
// import { loadObjectFromEnv } from "@/loading.js"

// test("loadObjectFromEnv loads from process.env by default", () => {
//   const schema = z.object({
//     var: z.string().optional(),
//   })

//   const originalValue = process.env.TEST_VAR
//   process.env.TEST_VAR = "test-value"

//   try {
//     const result = loadObjectFromEnv(schema, {
//       envPrefix: "TEST_",
//       skipDotenvLoading: true,
//     })

//     // loadObjectFromEnv использует removeEnvPrefix: true по умолчанию
//     // поэтому TEST_VAR становится VAR после удаления префикса
//     // Схема ожидает var, который соответствует VAR
//     assert.strictEqual(result.var, "test-value")
//   } finally {
//     if (originalValue !== undefined) {
//       process.env.TEST_VAR = originalValue
//     } else {
//       delete process.env.TEST_VAR
//     }
//   }
// })

// test("loadObjectFromEnv loads from custom env object", () => {
//   const schema = z.object({
//     host: z.string(),
//     port: z.number(),
//   })

//   const customEnv = {
//     APP_HOST: "localhost",
//     APP_PORT: "5432",
//   }

//   const result = loadObjectFromEnv(schema, {
//     env: customEnv,
//     envPrefix: "APP_",
//     skipDotenvLoading: true,
//   })

//   assert.strictEqual(result.host, "localhost")
//   assert.strictEqual(result.port, 5432)
// })

// test("loadObjectFromEnv loads from .env file", () => {
//   const schema = z.object({
//     dbHost: z.string(),
//     dbPort: z.number(),
//   })

//   const testEnvPath = join(tmpdir(), `test-env-${Date.now()}.env`)

//   try {
//     writeFileSync(testEnvPath, "APP_DB_HOST=localhost\nAPP_DB_PORT=5432\n", "utf-8")

//     const customEnv: Record<string, string | undefined> = {}

//     const result = loadObjectFromEnv(schema, {
//       env: customEnv,
//       envPrefix: "APP_",
//       skipDotenvLoading: false,
//       dotenvPath: testEnvPath,
//     })

//     assert.strictEqual(result.dbHost, "localhost")
//     assert.strictEqual(result.dbPort, 5432)
//   } finally {
//     if (existsSync(testEnvPath)) {
//       unlinkSync(testEnvPath)
//     }
//   }
// })

// test("loadObjectFromEnv skips dotenv loading when requested", () => {
//   const schema = z.object({
//     value: z.string().optional(),
//   })

//   const testEnvPath = join(tmpdir(), `test-env-${Date.now()}.env`)

//   try {
//     writeFileSync(testEnvPath, "APP_VALUE=from-file\n", "utf-8")

//     const customEnv: Record<string, string | undefined> = {}

//     const result = loadObjectFromEnv(schema, {
//       env: customEnv,
//       envPrefix: "APP_",
//       skipDotenvLoading: true,
//       dotenvPath: testEnvPath,
//     })

//     assert.strictEqual(result.value, undefined)
//   } finally {
//     if (existsSync(testEnvPath)) {
//       unlinkSync(testEnvPath)
//     }
//   }
// })

// test("loadObjectFromEnv merges with base object", () => {
//   const schema = z.object({
//     host: z.string(),
//     port: z.number(),
//     debug: z.boolean(),
//   })

//   const customEnv = {
//     APP_HOST: "localhost",
//   }

//   const result = loadObjectFromEnv(schema, {
//     env: customEnv,
//     envPrefix: "APP_",
//     skipDotenvLoading: true,
//     base: {
//       port: 5432,
//       debug: false,
//     },
//   })

//   assert.strictEqual(result.host, "localhost")
//   assert.strictEqual(result.port, 5432)
//   assert.strictEqual(result.debug, false)
// })

// test("loadObjectFromEnv handles nested objects", () => {
//   const schema = z.object({
//     db: z.object({
//       host: z.string(),
//       port: z.number(),
//     }),
//   })

//   const customEnv = {
//     APP_DB_HOST: "localhost",
//     APP_DB_PORT: "5432",
//   }

//   const result = loadObjectFromEnv(schema, {
//     env: customEnv,
//     envPrefix: "APP_",
//     skipDotenvLoading: true,
//   })

//   assert.strictEqual(result.db.host, "localhost")
//   assert.strictEqual(result.db.port, 5432)
// })

// test("loadObjectFromEnv uses default dotenv path", () => {
//   const schema = z.object({
//     value: z.string().optional(),
//   })

//   const testEnvPath = ".env.test.default"

//   try {
//     writeFileSync(testEnvPath, "APP_VALUE=default-path\n", "utf-8")

//     const customEnv: Record<string, string | undefined> = {}

//     const result = loadObjectFromEnv(schema, {
//       env: customEnv,
//       envPrefix: "APP_",
//       skipDotenvLoading: false,
//       dotenvPath: testEnvPath,
//     })

//     assert.strictEqual(result.value, "default-path")
//   } finally {
//     if (existsSync(testEnvPath)) {
//       unlinkSync(testEnvPath)
//     }
//   }
// })
