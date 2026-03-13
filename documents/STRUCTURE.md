# Структура @moontalk/env

> Организация файлов и директорий библиотеки env MoonTalk

## Содержание

- [Обзор](#обзор)
- [Корневая директория](#корневая-директория)
- [Конфигурация](#конфигурация)

## Обзор

`@moontalk/env` — standalone-библиотека для загрузки и парсинга переменных окружения. Интегрируется с Zod для валидации, поддерживает нейтральную (без Node.js) и node-специфичную сборки. Исходники в `lib/`, тесты в `tests/`, артефакты — в `dist/`.

## Корневая директория

```txt
env/
├── lib/                     # Исходный код библиотеки
├── tests/                   # Тесты
├── documents/               # Документация (SCRIPTS.md, STYLE_GUIDE.md, STRUCTURE.md)
├── dist/                    # Артефакты сборки (генерируется)
├── package.json
├── pnpm-workspace.yaml
├── tsconfig.json            # Конфигурация TypeScript
├── tsconfig.build.json      # Конфигурация для сборки
├── tsdown.config.ts         # Конфигурация tsdown
├── biome.json               # Линтер и форматтер Biome
├── gitflic-ci.yaml
├── .editorconfig
├── .gitignore
├── .cursorignore
├── .gitattributes
├── .npmrc
├── LICENSE.txt
└── README.md
```

## Конфигурация

- **tsconfig.json** — конфигурация TypeScript (включает `lib/` и `tests/`)
- **tsconfig.build.json** — расширяет tsconfig, только `lib/` для сборки
- **tsdown.config.ts** — сборка: `lib/index.ts` → `dist/neutral/`, `lib/index.node.ts` → `dist/node/`, ESM + d.ts
- **biome.json** — форматирование и линтинг
