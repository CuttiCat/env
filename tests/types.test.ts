import assert from "node:assert/strict"
import { test } from "node:test"
import type { AssertEqual } from "@cutticat/types"
import { toEnvTemplate } from "#/generation.ts"
import type { ObjectToEnvTemplate } from "#/types.ts"

type Config = {
  s3Bucket: string
  apiV2Url: string
  createdAt: Date
  db: { host2: string; port?: number }
}

const config: Config = {
  s3Bucket: "files",
  apiV2Url: "https://api.example.com/v2",
  createdAt: new Date(0),
  db: { host2: "localhost", port: 5432 },
}

export type ObjectToEnvTemplateCases = [
  // Digits stay attached to the word before them, as toEnvKey does at runtime
  AssertEqual<keyof ObjectToEnvTemplate<{ s3Bucket: string }>, "S3_BUCKET">,
  AssertEqual<keyof ObjectToEnvTemplate<{ apiV2Url: string }>, "API_V2_URL">,
  // Date is a leaf, not an object to walk into
  AssertEqual<ObjectToEnvTemplate<{ createdAt: Date }>, { CREATED_AT: Date }>,
  AssertEqual<
    ObjectToEnvTemplate<Config>,
    { S3_BUCKET: string } & { API_V2_URL: string } & { CREATED_AT: Date } & {
      DB_HOST2: string
    } & { DB_PORT: number | undefined }
  >,
]

test("ObjectToEnvTemplate keys match the keys toEnvTemplate produces", () => {
  const expected: (keyof ObjectToEnvTemplate<Config>)[] = [
    "S3_BUCKET",
    "API_V2_URL",
    "CREATED_AT",
    "DB_HOST2",
    "DB_PORT",
  ]

  assert.deepEqual(Object.keys(toEnvTemplate(config)), expected)
})
