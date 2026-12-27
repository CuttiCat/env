# @cutticat/env

Typed environment variables with Zod: parse them, load `.env` files and generate new ones.

## Table of Contents

- [Overview](#overview)
- [Installation](#installation)
- [Quick Start](#quick-start)
- [Entry Points](#entry-points)
- [API](#api)
- [How values are read](#how-values-are-read)
- [Lists and records](#lists-and-records)
- [Writing](#writing)
- [Upgrading from 2.x](#upgrading-from-2x)
- [Documentation](#documentation)
- [Requirements](#requirements)

## Overview

Everything in env is text, and a Zod schema wants numbers, booleans and nested objects. This library
takes both the names and the types from the schema: `db.port` is `DB_PORT`, and `123456` is a number
for `z.number()` and a string for `z.string()`. The same schema turns a config back into variables.

## Installation

Requires **Zod 4.1** or newer as a peer dependency (the same copy as in your application):

```bash
pnpm add @cutticat/env zod
```

## Quick Start

```typescript
import { z } from "zod"
import { decodeEnv, encodeEnv, stringifyEnv } from "@cutticat/env"
import { loadObjectFromEnv } from "@cutticat/env/node"

const ConfigSchema = z.object({
  db: z.object({
    host: z.string(),
    port: z.number().default(5432),
    password: z.string(),
  }),
})

// From variables you already have
const config = decodeEnv(ConfigSchema, { DB_HOST: "localhost", DB_PASSWORD: "123456" })
// { db: { host: "localhost", port: 5432, password: "123456" } }

// From process.env and a .env file
const loaded = loadObjectFromEnv(ConfigSchema, { envPrefix: "APP_", dotenvPath: ".env.local" })

// Back to a .env file
stringifyEnv(encodeEnv(ConfigSchema, config))
// "DB_HOST=localhost\nDB_PORT=5432\nDB_PASSWORD=123456\n"
```

## Entry Points

- **`@cutticat/env`** — neutral bundle, no Node.js dependencies.
- **`@cutticat/env/node`** — the same and `loadObjectFromEnv` (dotenv, `process.env`).

## API

| Function | Gives |
| --- | --- |
| `decodeEnv(schema, env, options?)` | The object of the schema, read from variables |
| `loadObjectFromEnv(schema, options?)` | The same from `process.env` and a `.env` file; only in `@cutticat/env/node` |
| `encodeEnv(schema, value, { envPrefix }?)` | Variables for an object, the reverse of `decodeEnv` |
| `stringifyEnv(env)` | Content of a `.env` file |
| `getEnvKeys(schema, { envPrefix }?)` | Names of all variables of the schema, to check `.env.example` |

Options of `decodeEnv`:

- `envPrefix` — prefix of every variable: with `APP_`, `port` is read from `APP_PORT`
- `base` — input to put under the variables, such as a config file; the variables win

Options of `loadObjectFromEnv` are `envPrefix`, `base` and:

- `env` — variables to read and to add the file to, `process.env` by default
- `dotenvPath`, `dotenvEncoding` — the file, `.env` in `utf-8` by default
- `skipDotenvLoading` — do not read the file

A variable that is already set wins over the file, and a missing file is not an error.

`getEnvKeys` gives a list as one variable, `HOSTS`: how many `HOSTS_0_NAME` there are depends on the
data. An object that contains itself outside a list has endless names, so `getEnvKeys` throws a
`TypeError` with the name of the field. `decodeEnv` reads such an object as deep as the variables go.

## How values are read

| Schema | Text |
| --- | --- |
| `z.string()` | Any, exactly as written |
| `z.number()` | What `Number()` takes: `80`, `-1.5`, `1e3`, `0x1F` |
| `z.bigint()` | An integer of any length |
| `z.boolean()` | `true`, `yes`, `y`, `t`, `on`, `1` and `false`, `no`, `n`, `f`, `off`, `0`, case ignored |
| `z.date()` | ISO 8601: a date, or a date and time with `Z` or an offset |
| `z.enum()`, `z.literal()` | One of the values, exactly; numbers work too |
| `z.union()` | The first variant that takes the text |
| Codecs, `z.preprocess()`, `z.stringbool()` | What their input side takes; a function gets the text itself |

A text that does not convert goes to the schema as it is, and the `ZodError` names the variable:
`PORT=abc` fails and does not become `NaN` or the default. An empty value is a value too: `PORT=`
fails, `NAME=` is an empty string. Prefer `z.number()` to `z.coerce.number()`, which takes `PORT=`
for `0`.

The conversion is `decodeText` of
[`@cutticat/zod-extras`](https://www.npmjs.com/package/@cutticat/zod-extras), which works for command
line options and query strings too.

The error lists every variable to fix:

```text
ZodError: Invalid environment variables
  DB_HOST: not set
  DB_PORT: Invalid input: expected number, received string
```

An object without variables is read as an empty one, so its fields are listed too. If all of them have
defaults, the object itself needs none.

There is no strict mode. To accept fewer spellings, describe the text in the schema, for example
`z.enum(["true", "false"])`.

In `z.union([z.string(), z.number()])` the string always wins, so put the narrower type first.

## Lists and records

- **Lists** (`z.array()`, `z.set()`, `z.tuple()`) — one variable, `IDS=1,2,3`, or one per item,
  `IDS_0=1`, `IDS_1=2`. If there are both, the numbered ones win. `IDS=` is an empty list.
- **Lists of objects** — `HOSTS_0_NAME=a`, `HOSTS_1_NAME=b`; `HOSTS=` is an empty list.
- **Records and maps** — `LIMITS=read=10,write=5`.

In a list a backslash escapes a comma, an `=` and a backslash: `TAGS=a\,b,c` is `["a,b", "c"]`.
Empty items are dropped, except in a tuple. Outside of lists a backslash means nothing special.

## Writing

`encodeEnv` passes the object through `z.encode()`, so a codec writes the form it reads: `20MB`, not
`20971520`. For that every transform has to be reversible. A `.transform()` or `z.preprocess()` works
one way only, and `encodeEnv` throws a `TypeError` with the name of the field; replace it with
`z.codec()`.

A list goes to one variable when its items fit there and to numbered ones when they do not, as with
objects, empty strings and spaces at the edges. `null` and `undefined` give no variable.

`encodeEnv` reads its result back before it returns. A value that would come out different throws a
`TypeError`: `"80"` in `z.union([z.number(), z.string()])`, an extra key of `z.looseObject()`, `null`
where a default would replace it.

`stringifyEnv` follows the format of [dotenv](https://github.com/motdotla/dotenv) and quotes a value
when dotenv would change it otherwise. A few values fit no quotes, for example one with `#` and a
backslash at the end; they throw a `TypeError`. Other tools read the same file in their own way:

- **Docker Compose** and shells replace `$NAME`, so a value with `$` goes to single quotes, unless it
  has a single quote inside or a backslash at the end.
- **Next.js** replaces `$NAME` inside quotes too and needs `\$`, which dotenv would read as two
  characters. Write such a value for Next.js by hand.
- **`docker run --env-file`** does not remove quotes and reads them as a part of the value.

## Upgrading from 2.x

- `parseEnv` is now `decodeEnv`, and `ParseEnvOptions` is `DecodeEnvOptions`.
- `removeEnvPrefix` is gone: `envPrefix` is always removed, as in `loadObjectFromEnv`. If you used
  `envPrefix: "APP_"` for a schema with `app` at the top, drop the option.
- `toEnvKey` is gone. `getEnvKeys` lists the names of a schema.
- `toEnvTemplate` and `generateEnvContent` are gone. Use
  `stringifyEnv(encodeEnv(schema, value))`, or `getEnvKeys(schema)` when only names matter.
- `\123` and `\true` are no longer an escape: the backslash stays in the string. Write `123` and
  `true`, and check the `.env` files on servers before the upgrade.
- `z.any()`, `z.unknown()`, `z.custom()` and functions of `z.preprocess()` get text, where they used
  to get a number or a boolean for `123` and `true`.
- `z.union([z.string(), z.number()])` reads `80` as a string: it takes the first variant.
- `z.coerce.date()` no longer takes milliseconds, such as `1700000000000`: it gets them as text.
- `z.literal(true)` takes only `true`, `z.literal(1)` only `1`, without other spellings.
- Items of numbered lists, `TAGS_0`, keep the spaces around them.
- Types `EnvTemplate`, `EnvTemplateToEnv`, `ObjectToEnv` and `ObjectToEnvTemplate` are gone, and
  `Env` takes no type parameter.
- Zod 4.1 is the minimum, for codecs.

## Documentation

Detailed documentation:

- [Project structure](documents/STRUCTURE.md)
- [Scripts](documents/SCRIPTS.md)
- [Style guide](documents/STYLE_GUIDE.md)
- [Contributing](documents/CONTRIBUTING.md)

Full API documentation is available in JSDoc comments. Use IDE autocomplete to browse it.

## Requirements

- Node.js >= 24.14.0
- pnpm >= 12.21.0
- TypeScript >= 5.9.0
- **zod** `^4.1.0` (peer dependency)
