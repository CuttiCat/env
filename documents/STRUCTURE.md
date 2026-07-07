# @cutticat/env Structure

> File and directory organization for the CuttiCat env library

## Table of Contents

- [Overview](#overview)
- [Root Directory](#root-directory)
- [Configuration](#configuration)

## Overview

`@cutticat/env` is a standalone library for loading and parsing environment variables. Integrates with Zod for validation, supports neutral (no Node.js) and node-specific builds. Source in `lib/`, tests in `tests/`, artifacts in `dist/`.

## Root Directory

```txt
env/
├── lib/                     # Library source code
├── tests/                   # Tests
├── documents/               # Documentation (SCRIPTS.md, STYLE_GUIDE.md, STRUCTURE.md)
├── dist/                    # Build artifacts (generated)
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json            # TypeScript configuration
├── tsconfig.build.json      # Build configuration
├── tsdown.config.ts         # tsdown configuration
├── biome.json               # Biome linter and formatter
├── gitflic-ci.yaml
├── .editorconfig
├── .gitignore
├── .cursorignore
├── .gitattributes
├── .npmrc
├── LICENSE.txt
└── README.md
```

## Configuration

- **tsconfig.json** — TypeScript configuration (includes `lib/` and `tests/`)
- **tsconfig.build.json** — extends tsconfig, only `lib/` for build
- **tsdown.config.ts** — build: `lib/index.ts` → `dist/neutral/`, `lib/index.node.ts` → `dist/node/`, ESM + d.ts
- **biome.json** — formatting and linting
