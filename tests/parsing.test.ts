import { test } from "node:test"
import assert from "node:assert"
import { z } from "zod"
import { compact, deepCompact, deepMerge } from "@cutticat/objects"
import { generateEnvContent, toEnvTemplate } from "@/generation.js"
import { parseEnv } from "@/parsing/index.js"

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
  // When removeEnvPrefix: false, keys keep the APP_ prefix
  // But the schema expects keys without prefix, so use removeEnvPrefix: true
  // or change the schema. Verifies that filtering works correctly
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
    removeEnvPrefix: true, // Remove prefix so keys match the schema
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

test("parseEnv parses primitive array from comma-separated string (numbers)", () => {
  const schema = z.object({
    ids: z.array(z.number()),
  })

  const env = {
    IDS: "1,2,3",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.ids, [1, 2, 3])
})

test("parseEnv parses primitive array with spaces after commas", () => {
  const schema = z.object({
    values: z.array(z.number()),
  })

  const env = {
    VALUES: "1, 2 , 3",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.values, [1, 2, 3])
})

test("parseEnv parses empty primitive array from empty string", () => {
  const schema = z.object({
    items: z.array(z.number()),
  })

  const env = {
    ITEMS: "",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.items, [])
})

test("parseEnv parses string array: true/false literals need backslash to stay strings", () => {
  const schema = z.object({
    tags: z.array(z.string()),
  })

  const env = {
    TAGS: "\\true,\\false,hello",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.tags, ["true", "false", "hello"])
})

test("parseEnv parses nested path array from env key", () => {
  const schema = z.object({
    app: z.object({
      ports: z.array(z.number()),
    }),
  })

  const env = {
    APP_PORTS: "8080,8443",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.app.ports, [8080, 8443])
})

test("parseEnv parses escaped comma in string array elements", () => {
  const schema = z.object({
    tags: z.array(z.string()),
  })

  const env = {
    TAGS: "a\\,b,c",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.tags, ["a,b", "c"])
})

test("parseEnv parses escaped backslash in string array elements", () => {
  const schema = z.object({
    tags: z.array(z.string()),
  })

  const env = {
    TAGS: "a\\\\b,c",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.tags, ["a\\b", "c"])
})

// /* --- Indexed keys HOSTS_0 / HOSTS_1, schema — object with keys "0","1" (not z.array) --- */

test("parseEnv reads indexed env keys HOSTS_0, HOSTS_1 when schema uses object with string keys 0, 1", () => {
  const schema = z.object({
    hosts: z.object({
      "0": z.string(),
      "1": z.string(),
    }),
  })

  const env = {
    HOSTS_0: "alpha",
    HOSTS_1: "beta",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.hosts, { "0": "alpha", "1": "beta" })
})

test("parseEnv indexed keys work with nested path APP_CONFIG_ITEMS_0", () => {
  const schema = z.object({
    app: z.object({
      config: z.object({
        items: z.object({
          "0": z.string(),
          "1": z.string(),
        }),
      }),
    }),
  })

  const env = {
    APP_CONFIG_ITEMS_0: "first",
    APP_CONFIG_ITEMS_1: "second",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.app.config.items, { "0": "first", "1": "second" })
})

test("parseEnv round-trip: toEnvTemplate array + CSV in env parses back as z.array", () => {
  const template = toEnvTemplate({
    hosts: ["x", "y"],
  })

  assert.deepStrictEqual(template.HOSTS, ["x", "y"])

  const schema = z.object({
    hosts: z.array(z.string()),
  })

  const env: Record<string, string> = {
    HOSTS: "x,y",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.hosts, ["x", "y"])
})

test("parseEnv indexed numeric values under HOSTS_0 with number schema", () => {
  const schema = z.object({
    ports: z.object({
      "0": z.number(),
      "1": z.number(),
    }),
  })

  const env = {
    PORTS_0: "443",
    PORTS_1: "80",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.ports, { "0": 443, "1": 80 })
})

// /* --- Edge cases: z.array CSV --- */

test("parseEnv CSV array: negative numbers", () => {
  const schema = z.object({
    xs: z.array(z.number()),
  })

  const env = { XS: "-1,-2,0" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.xs, [-1, -2, 0])
})

test("parseEnv CSV array: booleans", () => {
  const schema = z.object({
    flags: z.array(z.boolean()),
  })

  const env = { FLAGS: "true,false,TRUE" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.flags, [true, false, true])
})

test("parseEnv CSV array: drops empty segments between commas", () => {
  const schema = z.object({
    xs: z.array(z.number()),
  })

  const env = { XS: "1,,2,,,3" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.xs, [1, 2, 3])
})

test("parseEnv CSV array: leading and trailing commas trim empty segments", () => {
  const schema = z.object({
    xs: z.array(z.number()),
  })

  const env = { XS: ",1,2," }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.xs, [1, 2])
})

test("parseEnv CSV string array: unicode segments without escaping", () => {
  const schema = z.object({
    labels: z.array(z.string()),
  })

  const env = { LABELS: "café,naïve,русский" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.labels, ["café", "naïve", "русский"])
})

test("parseEnv CSV: lone backslash at end of segment is preserved", () => {
  const schema = z.object({
    tags: z.array(z.string()),
  })

  const env = { TAGS: "a\\" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.tags, ["a\\"])
})

test("parseEnv CSV: segment is only escaped comma", () => {
  const schema = z.object({
    tags: z.array(z.string()),
  })

  const env = { TAGS: "\\,,x" }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.tags, [",", "x"])
})

test("parseEnv optional array field omitted in env uses undefined", () => {
  const schema = z.object({
    tags: z.array(z.string()).optional(),
  })

  const result = parseEnv(
    schema,
    {},
    {
      envPrefix: "",
      removeEnvPrefix: false,
    }
  )

  assert.strictEqual(result.tags, undefined)
})

test("parseEnv optional array merged from base when env omits key", () => {
  const schema = z.object({
    tags: z.array(z.string()).optional(),
  })

  const result = parseEnv(
    schema,
    {},
    {
      envPrefix: "",
      removeEnvPrefix: false,
      base: { tags: ["from", "base"] },
    }
  )

  assert.deepStrictEqual(result.tags, ["from", "base"])
})

test("parseEnv CSV array with envPrefix and removeEnvPrefix", () => {
  const schema = z.object({
    ids: z.array(z.number()),
  })

  const env = {
    APP_IDS: "10,20",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "APP_",
    removeEnvPrefix: true,
  })

  assert.deepStrictEqual(result.ids, [10, 20])
})

test("parseEnv indexed keys with envPrefix and removeEnvPrefix", () => {
  const schema = z.object({
    hosts: z.object({
      "0": z.string(),
    }),
  })

  const env = {
    APP_HOSTS_0: "only",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "APP_",
    removeEnvPrefix: true,
  })

  assert.deepStrictEqual(result.hosts, { "0": "only" })
})

test("parseEnv z.array CSV still works when LIST_0-style keys are not exact primitive indices", () => {
  const schema = z.object({
    list: z.array(z.string()),
  })

  const env = {
    LIST: "a,b",
    /* `LIST_0_FOO` does not match ^LIST_\\d+$ — does not switch to indexes; CSV remains */
    LIST_0_FOO: "noise",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.list, ["a", "b"])
})

test("parseEnv z.array of primitives prefers LIST_0, LIST_1 over CSV when both patterns exist", () => {
  const schema = z.object({
    list: z.array(z.string()),
  })

  const env = {
    LIST: "ignored,csv",
    LIST_0: "first",
    LIST_1: "second",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.list, ["first", "second"])
})

test("parseEnv z.array of objects requires HOSTS_0_* indexed keys", () => {
  const schema = z.object({
    hosts: z.array(
      z.object({
        name: z.string(),
        port: z.number(),
      })
    ),
  })

  const env = {
    HOSTS_0_NAME: "a",
    HOSTS_0_PORT: "1",
    HOSTS_1_NAME: "b",
    HOSTS_1_PORT: "2",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.hosts, [
    { name: "a", port: 1 },
    { name: "b", port: 2 },
  ])
})

test("parseEnv z.array of objects: empty string sentinel yields empty array", () => {
  const schema = z.object({
    hosts: z.array(
      z.object({
        id: z.string(),
      })
    ),
  })

  const result = parseEnv(
    schema,
    { HOSTS: "" },
    {
      envPrefix: "",
      removeEnvPrefix: false,
    }
  )

  assert.deepStrictEqual(result.hosts, [])
})

test("parseEnv z.array of objects nested field under app", () => {
  const schema = z.object({
    app: z.object({
      replicas: z.array(
        z.object({
          zone: z.string(),
        })
      ),
    }),
  })

  const env = {
    APP_REPLICAS_0_ZONE: "eu",
    APP_REPLICAS_1_ZONE: "us",
  }

  const result = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(result.app.replicas, [{ zone: "eu" }, { zone: "us" }])
})

test("round-trip: string lookalikes stay strings after generateEnvContent + parseEnv", () => {
  const config = {
    code: "123",
    flag: "true",
    off: "false",
    leadingSlash: "\\x",
    tags: ["001", "TRUE", "plain"],
    port: 123,
    enabled: true,
  }

  const schema = z.object({
    code: z.string(),
    flag: z.string(),
    off: z.string(),
    leadingSlash: z.string(),
    tags: z.array(z.string()),
    port: z.number(),
    enabled: z.boolean(),
  })

  const envText = generateEnvContent(toEnvTemplate(config))
  const env: Record<string, string> = {}
  for (const line of envText.split("\n")) {
    if (line.trim() === "") continue
    const eq = line.indexOf("=")
    if (eq === -1) continue
    env[line.slice(0, eq)] = line.slice(eq + 1)
  }

  const parsed = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(parsed, config)
})

test("round-trip: toEnvTemplate array of objects + generateEnvContent + parseEnv", () => {
  const config = {
    public: {
      extraLegalDocuments: [
        { title: "Doc A", href: "/a" },
        { title: "Doc B", href: "/b" },
      ],
    },
  }

  const template = toEnvTemplate(config)
  assert.strictEqual(template.PUBLIC_EXTRA_LEGAL_DOCUMENTS_0_TITLE, "Doc A")
  assert.strictEqual(template.PUBLIC_EXTRA_LEGAL_DOCUMENTS_0_HREF, "/a")
  assert.strictEqual(template.PUBLIC_EXTRA_LEGAL_DOCUMENTS_1_TITLE, "Doc B")
  assert.strictEqual(template.PUBLIC_EXTRA_LEGAL_DOCUMENTS_1_HREF, "/b")

  const schema = z.object({
    public: z.object({
      extraLegalDocuments: z.array(
        z.object({
          title: z.string(),
          href: z.string(),
        })
      ),
    }),
  })

  const envText = generateEnvContent(template)
  const env: Record<string, string> = {}
  for (const line of envText.split("\n")) {
    if (line.trim() === "") continue
    const eq = line.indexOf("=")
    if (eq === -1) continue
    env[line.slice(0, eq)] = line.slice(eq + 1)
  }

  const parsed = parseEnv(schema, env, {
    envPrefix: "",
    removeEnvPrefix: false,
  })

  assert.deepStrictEqual(parsed.public.extraLegalDocuments, config.public.extraLegalDocuments)
})

/*
 * parseEnv: deepCompact + deepMerge — difference from compact, pipeline regressions.
 */
test("compact: removes only top-level null/undefined", () => {
  assert.deepStrictEqual(compact({ a: undefined, b: null, c: 1 } as object), { c: 1 })
})

test("compact: does not strip undefined inside nested objects", () => {
  const out = compact({ outer: { inner: undefined }, x: 1 } as object)
  assert.deepStrictEqual(out, { outer: { inner: undefined }, x: 1 })
})

test("deepMerge after compact: nested undefined still overwrites same path in base (why parseEnv uses deepCompact)", () => {
  const base = { cfg: { token: "from-base" } }
  const envSide = { cfg: { token: undefined } }
  const merged = deepMerge([base, compact(envSide as object)])
  assert.strictEqual((merged as { cfg: { token?: string } }).cfg.token, undefined)
})

test("deepMerge after deepCompact: nested undefined does not overwrite base (parseEnv pipeline)", () => {
  const base = { cfg: { token: "from-base" } }
  const envSide = { cfg: { token: undefined } }
  const merged = deepMerge([base, deepCompact(envSide as object)])
  assert.strictEqual((merged as { cfg: { token?: string } }).cfg.token, "from-base")
})

test("parseEnv: partial nested object with field defaults does not wipe set env keys", () => {
  const schema = z.object({
    cutticat: z.object({
      minio: z.object({
        host: z.string().default("localhost"),
        port: z.number().default(9000),
        user: z.string().default("cutticat"),
      }),
    }),
  })

  const result = parseEnv(
    schema,
    { CUTTICAT_MINIO_HOST: "minio" },
    {
      envPrefix: "",
      removeEnvPrefix: false,
    }
  )

  assert.strictEqual(result.cutticat.minio.host, "minio")
  assert.strictEqual(result.cutticat.minio.port, 9000)
  assert.strictEqual(result.cutticat.minio.user, "cutticat")
})

test("parseEnv: optional nested leaf absent in env — base kept (missing leaf becomes outer: undefined, deepCompact drops top level)", () => {
  const schema = z.object({
    outer: z.object({
      inner: z.string().optional(),
    }),
  })

  const result = parseEnv(
    schema,
    {},
    {
      envPrefix: "",
      removeEnvPrefix: false,
      base: { outer: { inner: "from-base" } },
    }
  )

  // No OUTER_INNER → buildObjectFromPath on leaf returns undefined → { outer: undefined };
  // deepCompact removes such key → env-side without outer → base is not overwritten.
  assert.strictEqual(result.outer.inner, "from-base")
})
