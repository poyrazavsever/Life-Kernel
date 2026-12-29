import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, resolve } from "node:path";

/**
 * Names from before the project was called Life Mentor Agent. An existing install keeps working with them:
 * nothing on disk is renamed, and the new name wins wherever both exist.
 */
const ENV = "LIFE_MENTOR_";
const OLD_ENV = "LIFEKERNEL_";
export const CONFIG_FILE = "life-mentor.config.json";
export const OLD_CONFIG_FILE = "lifekernel.config.json";
const STATE_DIR = ".life-mentor-data";
const OLD_STATE_DIR = ".lifekernel-data";
export const VAULT_META_DIR = ".life-mentor";
export const OLD_VAULT_META_DIR = ".lifekernel";

/**
 * Give every variable set under one prefix its counterpart under the other. Both directions matter: the code
 * reads the new names, while a config may still name an old variable (for example `"topicEnv": "LIFEKERNEL_NTFY_TOPIC"`).
 */
export function aliasEnv(env: NodeJS.ProcessEnv = process.env): void {
  for (const [key, value] of Object.entries(env)) {
    if (value === undefined) continue;
    if (key.startsWith(OLD_ENV)) env[ENV + key.slice(OLD_ENV.length)] ??= value;
    else if (key.startsWith(ENV)) env[OLD_ENV + key.slice(ENV.length)] ??= value;
  }
}

/** The config to use when none is named: the environment's, else the file in `dir` under its new or old name. */
export function defaultConfigPath(dir: string, env: NodeJS.ProcessEnv = process.env): string {
  const named = env[`${ENV}CONFIG`] ?? env[`${OLD_ENV}CONFIG`];
  if (named) return named;
  const old = resolve(dir, OLD_CONFIG_FILE);
  const current = resolve(dir, CONFIG_FILE);
  return !existsSync(current) && existsSync(old) ? old : current;
}

/** The state directory for a config that names none, so an existing one is never left behind. */
export function defaultStateDir(base: string): string {
  return !existsSync(join(base, STATE_DIR)) && existsSync(join(base, OLD_STATE_DIR)) ? OLD_STATE_DIR : STATE_DIR;
}

/** The folder in a vault that holds its marker file. */
export function vaultMetaDir(vaultPath: string): string {
  return !existsSync(join(vaultPath, VAULT_META_DIR)) && existsSync(join(vaultPath, OLD_VAULT_META_DIR)) ? OLD_VAULT_META_DIR : VAULT_META_DIR;
}

/** Scopes as they are named today; saved tokens and connected apps may still carry `lifekernel:read`. */
export function currentScopes(scopes: string[]): string[] {
  return [...new Set(scopes.map((scope) => scope.replace(/^lifekernel:/, "life-mentor:")))];
}

/** The template language of the vault in a folder, or null when the folder holds none. Vaults from before the choice are English. */
export async function vaultLocale(vault: string): Promise<string | null> {
  try { return (JSON.parse(await readFile(join(vault, vaultMetaDir(vault), "vault.json"), "utf8")) as { locale?: string }).locale ?? "en"; } catch (error: unknown) {
    if ((error as NodeJS.ErrnoException).code === "ENOENT") return null;
    throw error;
  }
}
