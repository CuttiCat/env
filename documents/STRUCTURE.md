# @cutticat/env Structure

> File and directory organization for the CuttiCat env library

## Table of Contents

- [Overview](#overview)
- [Root Directory](#root-directory)
- [Configuration](#configuration)

## Overview

`@cutticat/env` is a standalone library for reading and writing environment variables. Integrates
with Zod for validation, supports neutral (no Node.js) and node-specific builds. Source in `lib/`,
tests in `tests/`, artifacts in `dist/`.

A value takes two steps in each direction. `decodeText` and `encodeText` of `@cutticat/zod-extras`
convert a text to the input type of the schema and back; Zod turns the input into the output and back
with `parse` and `z.encode`. What is left here is about env itself: `internal/fields.ts` walks the
schema and finds the variables of every field. `encodeEnv` reads its result back, so the writing side
does not check what env can hold.

## Root Directory

- `env/`
  - `lib/` — Library source code
    - `index.ts` — neutral entry
    - `index.node.ts` — Node.js entry: the neutral one and `loading.ts`
    - `decoding.ts` — `decodeEnv`: variables into the object of a schema
    - `encoding.ts` — `encodeEnv`: an object back into variables
    - `files.ts` — `stringifyEnv`: content of a `.env` file
    - `keys.ts` — `getEnvKeys`: names of all variables of a schema
    - `loading.ts` — `loadObjectFromEnv`: `.env` file and `process.env`
    - `types.ts` — `Env`
    - `internal/` — not exported from the package
      - `fields.ts` — reads and writes a field with everything inside it
      - `paths.ts` — `toEnvKey`: name of a variable for a path
  - `tests/` — Tests, mirror `lib/`; the format of texts is tested in `@cutticat/zod-extras`
  - `documents/` — Documentation (SCRIPTS.md, STYLE_GUIDE.md, STRUCTURE.md)
  - `dist/` — Build artifacts (generated)
  - `package.json`
  - `pnpm-workspace.yaml`
  - `tsconfig.json` — TypeScript configuration
  - `tsconfig.build.json` — Build configuration
  - `tsdown.config.ts` — tsdown configuration
  - `biome.json` — Biome linter and formatter
  - `.markdownlint.json`
  - `gitflic-ci.yaml`
  - `.editorconfig`
  - `.husky/` — git hooks (`pre-commit`, `pre-push`), installed by `pnpm install`
  - `.vscode/`
    - `settings.json` — shared editor settings
    - `extensions.json` — recommended VS Code extensions
  - `.gitignore`
  - `.gitattributes`
  - `LICENSE.txt`
  - `README.md`

## Configuration

- **package.json** `imports` — subpath import `#/*` → `./lib/*`; tests import the code under
  test through it
- **tsconfig.json** — TypeScript 7 for `lib/` and `tests/`; `.ts` import extensions and erasable
  syntax only, so Node.js runs the sources as is; `lib` matches the `engines.node` floor
- **tsconfig.build.json** — extends tsconfig, only `lib/` for build, with `isolatedDeclarations`
- **tsdown.config.ts** — build: `lib/index.ts` → `dist/neutral/`, `lib/index.node.ts` →
  `dist/node/`, ESM + d.ts
- **biome.json** — lint, format and import order (Markdown formatter off); the rules it
  enforces are listed in [STYLE_GUIDE.md](STYLE_GUIDE.md#checked-by-tools)
- **pnpm-workspace.yaml** — pnpm dependency permissions; tsdown agent skills are denied
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code settings
- **.vscode/extensions.json** — Biome, markdownlint and TypeScript 7 recommendations
