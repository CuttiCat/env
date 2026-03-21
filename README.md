# @moontalk/env

Библиотека для загрузки, парсинга и генерации переменных окружения в проекте MoonTalk.

## Содержание

- [Обзор](#обзор)
- [Установка](#установка)
- [Быстрый старт](#быстрый-старт)
- [Точки входа](#точки-входа)
- [API](#api)
- [Особенности](#особенности)
- [Документация](#документация)
- [Требования](#требования)

## Обзор

Библиотека предоставляет функции для парсинга переменных окружения через Zod, загрузки из `.env` файлов и генерации `.env` содержимого. Поддерживает вложенные объекты — ключи автоматически преобразуются в SNAKE_CASE (например, `db.host` → `DB_HOST`).

## Установка

Нужен **Zod 4** как peer-зависимость (та же копия, что и в приложении):

```bash
pnpm add @moontalk/env zod
```

## Быстрый старт

```typescript
import { z } from "zod"
import { parseEnv, toEnvTemplate, generateEnvContent } from "@moontalk/env"
import { loadObjectFromEnv } from "@moontalk/env/node"

// Схема конфига
const schema = z.object({
  db: z.object({
    host: z.string(),
    port: z.number(),
  }),
})

// Парсинг из готового объекта (neutral)
const config = parseEnv(schema, process.env, {
  envPrefix: "APP_",
  removeEnvPrefix: true,
})

// Загрузка из .env файла (node)
const configFromFile = loadObjectFromEnv(schema, {
  envPrefix: "APP_",
  dotenvPath: ".env.local",
})

// Генерация .env содержимого
const template = toEnvTemplate({ db: { host: "localhost", port: 5432 } })
generateEnvContent(template, "APP_")
// "APP_DB_HOST=localhost\nAPP_DB_PORT=5432\n"
```

## Точки входа

- **`@moontalk/env`** — neutral bundle: типы, парсинг, генерация, пути. Без зависимостей от Node.js.
- **`@moontalk/env/node`** — node bundle: то же самое + `loadObjectFromEnv` (dotenv, process.env).

## API

### Функции

- `parseEnv(schema, env, options?)` — парсит env в типизированный объект по Zod схеме
- `loadObjectFromEnv(schema, options?)` — загружает `.env`, затем парсит (только `@moontalk/env/node`)
- `toEnvTemplate(value, prefix?)` — преобразует объект в плоский шаблон с SNAKE_CASE ключами
- `generateEnvContent(env, prefix?)` — генерирует строку `.env` из шаблона
- `toEnvKey(path)` — преобразует путь `["db", "host"]` в ключ `"DB_HOST"`

### Типы

- `EnvTemplate` — шаблон переменных окружения
- `ObjectToEnv<T>` — преобразование типа объекта в тип env (SNAKE_CASE ключи)
- `ParseEnvOptions` — опции парсинга (`envPrefix`, `removeEnvPrefix`, `base`)
- `LoadObjectFromEnvOptions` — опции загрузки (`env`, `envPrefix`, `dotenvPath` и др.)

## Особенности

- **Массивы в `toEnvTemplate`** — один ключ со значением-массивом: `{ hosts: ["a","b"] }` → `{ HOSTS: ["a","b"] }`. В `generateEnvContent` такой массив сериализуется в CSV в одной строке.
- **`null` в `generateEnvContent`** — ключи с `null` пропускаются (формат `.env` не поддерживает null).
- **Авто-конвертация в `parseEnv`** — строки `"true"`/`"false"` → boolean, чисто числовые строки → number. Пустая строка `""` остаётся строкой. Префикс `\` отключает авто-конвертацию (например `\true` → строка `"true"`).
- **Массивы примитивов в `parseEnv`** — либо одна переменная CSV (`IDS=1,2,3`, пустое → `[]`), либо индексы `IDS_0`, `IDS_1`, … (если в env есть хотя бы один ключ вида `IDS_<n>` **без** суффикса после `_<n>`, используется индексированный формат; CSV в `IDS` тогда игнорируется). В CSV элементах: `\,` и `\\`; в `generateEnvContent` для массивов строк — то же экранирование.
- **Массивы объектов в `parseEnv`** — индексированные ключи `HOSTS_0_NAME`, `HOSTS_1_PORT`, …; пустой массив задаётся явно: `HOSTS=` (как `IDS=` для примитивов). В шаблоне из `toEnvTemplate` массив лежит целиком под `HOSTS`; в env для объектов по-прежнему нужны индексированные ключи или сентинел `HOSTS=`.
- **`base` в `parseEnv`** — можно передать объект с дефолтами: он сливается с тем, что прочитано из env; значения из env имеют приоритет при совпадении путей.

## Документация

Подробная документация:

- [Структура проекта](documents/STRUCTURE.md)
- [Скрипты](documents/SCRIPTS.md)
- [Руководство по стилю](documents/STYLE_GUIDE.md)

Полная документация API доступна в JSDoc-комментариях. Используйте автодополнение IDE для просмотра.

## Требования

- Node.js >= 22.0.0
- pnpm >= 10.17.0
- TypeScript >= 5.9.0
- **zod** `^4` (peer dependency)
