import assert from "node:assert/strict"
import { test } from "node:test"
import dotenv from "dotenv"
import { stringifyEnv } from "#/files.ts"

test("stringifyEnv writes a line for every variable and skips undefined", () => {
  assert.strictEqual(stringifyEnv({ A: "1", B: undefined, C: "" }), "A=1\nC=\n")
  assert.strictEqual(stringifyEnv({}), "")
})

test("stringifyEnv quotes only what dotenv would change", () => {
  assert.strictEqual(stringifyEnv({ A: "it's a = b" }), "A=it's a = b\n")
  assert.strictEqual(stringifyEnv({ A: "x # y" }), "A='x # y'\n")
  assert.strictEqual(stringifyEnv({ A: "it's # y" }), 'A="it\'s # y"\n')
})

test("stringifyEnv puts a value with $ in single quotes when they fit", () => {
  assert.strictEqual(stringifyEnv({ A: "p$x1" }), "A='p$x1'\n")
  // dotenv takes these two without quotes, and other quotes would not keep `$` from a shell
  assert.strictEqual(stringifyEnv({ A: "it's $x" }), "A=it's $x\n")
  assert.strictEqual(stringifyEnv({ A: "$x\\" }), "A=$x\\\n")
})

test("stringifyEnv output is read back by dotenv unchanged", () => {
  const env = {
    EMPTY: "",
    HASH: "a#b",
    EDGES: " a ",
    LINES: "a\nB=evil\n",
    WINDOWS_LINES: "a\r\nb",
    QUOTED: '"a"',
    MIXED: `'a' "b" #`,
    LITERAL_ESCAPE: "'\\n' #",
    ALL_QUOTES: "a'b\"c`d",
    BACKSLASH: "C:\\dir\\",
    EMPTY_AGAIN: "",
    LINE_SEPARATOR: "a\u2028''",
    DOLLAR: "p$x'\"`1",
    LAST: "z",
  }

  assert.deepStrictEqual({ ...dotenv.parse(stringifyEnv(env)) }, env)
})

test("stringifyEnv throws for a value no quotes can hold", () => {
  assert.throws(() => stringifyEnv({ A: "'\"`#" }), /TypeError: Value of A/)
  assert.throws(() => stringifyEnv({ A: 'a\r"' }), /TypeError: Value of A/)
  // dotenv would run into the next variable
  assert.throws(() => stringifyEnv({ A: "p#\\", B: "#fff" }), /TypeError: Value of A/)
})

test("stringifyEnv throws for a name dotenv does not read", () => {
  assert.throws(() => stringifyEnv({ ИМЯ: "a" }), /TypeError: Name of a variable/)
  assert.throws(() => stringifyEnv({ "A B": "a" }), /TypeError: Name of a variable.*got "A B"/)
  assert.throws(() => stringifyEnv({ "A=1\nB": "a" }), /TypeError: Name of a variable/)
})
