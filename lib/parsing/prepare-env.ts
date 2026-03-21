import { pickBy, mapKeys } from "@moontalk/objects"
import type { Env } from "../types.js"

export function prepareEnv(
  env: Readonly<Env>,
  envPrefix: string,
  removeEnvPrefix: boolean
): Record<string, string | undefined> {
  if (envPrefix.length === 0) return env

  const filteredEnv = pickBy(env, key => key.startsWith(envPrefix)) as Env

  if (!removeEnvPrefix) return filteredEnv

  return mapKeys(filteredEnv, key => key.slice(envPrefix.length)) as Env
}
