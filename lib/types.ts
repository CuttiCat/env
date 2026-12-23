import type { FullyUndefinable } from "@cutticat/types"

/** Environment variables: names and texts, as in `process.env`. */
export type Env = FullyUndefinable<Record<string, string>>
