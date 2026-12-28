import assert from "node:assert/strict"
import { test } from "node:test"
import { toEnvKey } from "#/internal/paths.ts"

test("toEnvKey converts simple path", () => {
  assert.strictEqual(toEnvKey(["db"]), "DB")
  assert.strictEqual(toEnvKey(["host"]), "HOST")
})

test("toEnvKey converts nested path", () => {
  assert.strictEqual(toEnvKey(["db", "host"]), "DB_HOST")
  assert.strictEqual(toEnvKey(["api", "timeout", "seconds"]), "API_TIMEOUT_SECONDS")
})

test("toEnvKey converts camelCase to SNAKE_CASE", () => {
  assert.strictEqual(toEnvKey(["databaseHost"]), "DATABASE_HOST")
  assert.strictEqual(toEnvKey(["api", "requestTimeout"]), "API_REQUEST_TIMEOUT")
})

test("toEnvKey converts kebab-case to SNAKE_CASE", () => {
  assert.strictEqual(toEnvKey(["database-host"]), "DATABASE_HOST")
  assert.strictEqual(toEnvKey(["api", "request-timeout"]), "API_REQUEST_TIMEOUT")
})

test("toEnvKey handles empty path", () => {
  assert.strictEqual(toEnvKey([]), "")
})

test("toEnvKey handles single character keys", () => {
  assert.strictEqual(toEnvKey(["a"]), "A")
  assert.strictEqual(toEnvKey(["a", "b", "c"]), "A_B_C")
})
