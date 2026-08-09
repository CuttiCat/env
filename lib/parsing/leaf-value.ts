/**
 * Parses a single env leaf string into string | number | boolean.
 *
 * - `""` stays `""`
 * - `"true"` / `"false"` (case-insensitive, trimmed) → boolean
 * - purely numeric strings → number
 * - a leading `\` disables auto-conversion (`\123` → `"123"`, `\true` → `"true"`)
 */
export function parseLeafValue(raw: string): string | number | boolean {
  if (raw === "") return ""

  const trimmed = raw.trim()

  if (trimmed === "") return ""
  if (trimmed[0] === "\\") return trimmed.slice(1)

  const lower = trimmed.toLowerCase()

  if (lower === "true") return true
  if (lower === "false") return false

  const number = Number(trimmed)

  if (!Number.isNaN(number)) return number

  return raw
}

/**
 * Prefixes a string with `\` when {@link parseLeafValue} would not round-trip it as the same string
 * (numeric / boolean lookalikes, or a leading backslash that would be stripped).
 */
export function escapeLeafStringForEnv(value: string): string {
  return needsLeafStringEscape(value) ? `\\${value}` : value

  function needsLeafStringEscape(value: string): boolean {
    if (value === "") return false

    const trimmed = value.trim()

    if (trimmed === "") return false
    if (trimmed[0] === "\\") return true

    const lower = trimmed.toLowerCase()

    if (lower === "true" || lower === "false") return true

    return !Number.isNaN(Number(trimmed))
  }
}
