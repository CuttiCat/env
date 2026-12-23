import type { Env } from "./types.ts"

/**
 * Writes environment variables as the content of a `.env` file that
 * [dotenv](https://github.com/motdotla/dotenv) reads back unchanged. A value is quoted only when it
 * has to be: `#`, a line break, a space at the edge, a quote at the start. A value with `$` goes to
 * single quotes when they fit, since Docker Compose and shells replace `$NAME` without them.
 *
 * @param env - Environment variables, such as the result of `encodeEnv`. `undefined` is skipped.
 * @returns A `KEY=value` line for every variable; an empty string when there are none.
 * @throws {TypeError} When the format cannot hold a variable: a name with other characters than
 * Latin letters, digits, `_`, `.` and `-`, or a value that needs quotes and fits none, such as one
 * with `#` and a backslash at the end, or with `\r` and `"`.
 *
 * @example
 * ```typescript
 * stringifyEnv({ HOST: "localhost", PASSWORD: "p#ss" }) // "HOST=localhost\nPASSWORD='p#ss'\n"
 * ```
 */
export function stringifyEnv(env: Readonly<Env>): string {
  return Object.entries(env)
    .map(([key, value]) => (value === undefined ? "" : `${checkKey(key)}=${quote(key, value)}\n`))
    .join("")

  // Helpers

  function checkKey(key: string): string {
    if (/^[\w.-]+$/.test(key)) return key
    throw new TypeError(
      'Name of a variable can have only Latin letters, digits, "_", "." and "-", ' +
        `got ${JSON.stringify(key)}`
    )
  }

  function quote(key: string, value: string): string {
    // A backslash before the closing quote escapes it: the value would run into the next line
    const fitsQuotes = !value.endsWith("\\")
    // Inside quotes a raw `\r` turns into `\n`; only double quotes have escapes, `\n` and `\r`
    const fitsSingleQuotes = fitsQuotes && !/['\r]/.test(value)
    const fitsDoubleQuotes = fitsQuotes && !/"|\\[nr]/.test(value)
    const fitsBackticks = fitsQuotes && !/[`\r]/.test(value)

    const fitsBare = value === value.trim() && !/[#\r\n\u2028\u2029]|^['"`]/.test(value)
    // Docker Compose and shells replace `$NAME` everywhere but in single quotes
    const isBetterQuoted = value.includes("$") && fitsSingleQuotes

    if (fitsBare && !isBetterQuoted) return value
    if (fitsSingleQuotes) return `'${value}'`
    if (fitsDoubleQuotes) return `"${value.replaceAll("\r", "\\r")}"`
    if (fitsBackticks) return `\`${value}\``

    // The value may be a secret, so the message does not show it
    throw new TypeError(`Value of ${key} needs quotes, and no kind of quotes can hold it`)
  }
}
