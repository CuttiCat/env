# @cutticat/env Structure

> File and directory organization for the CuttiCat env library

## Table of Contents

- [Overview](#overview)
- [Root Directory](#root-directory)
- [Configuration](#configuration)

## Overview

`@cutticat/env` is a standalone library for loading and parsing environment variables. Integrates
with Zod for validation, supports neutral (no Node.js) and node-specific builds. Source in `lib/`,
tests in `tests/`, artifacts in `dist/`.

## Root Directory

- `env/`
  - `lib/` — Library source code
  - `tests/` — Tests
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
- **biome.json** — formatting and linting (Markdown formatter off)
- **pnpm-workspace.yaml** — pnpm dependency permissions; tsdown agent skills are denied
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code settings
- **.vscode/extensions.json** — Biome, markdownlint and TypeScript 7 recommendations
