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
  - `.vscode/`
    - `settings.json` — shared editor settings
    - `extensions.json` — recommended VS Code / Cursor extensions
  - `.gitignore`
  - `.cursorignore`
  - `.gitattributes`
  - `.npmrc`
  - `LICENSE.txt`
  - `README.md`

## Configuration

- **tsconfig.json** — TypeScript configuration (includes `lib/` and `tests/`)
- **tsconfig.build.json** — extends tsconfig, only `lib/` for build
- **tsdown.config.ts** — build: `lib/index.ts` → `dist/neutral/`, `lib/index.node.ts` →
  `dist/node/`, ESM + d.ts
- **biome.json** — formatting and linting
- **.markdownlint.json** — Markdown line length **100** (MD013); see
  [STYLE_GUIDE.md](STYLE_GUIDE.md#markdown)
- **.vscode/settings.json** — shared VS Code / Cursor settings
- **.vscode/extensions.json** — Biome + markdownlint recommendations
