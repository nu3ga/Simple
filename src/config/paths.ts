import os from "node:os";
import path from "node:path";

export const DEFAULT_GATEWAY_PORT = 18789;
const CONFIG_FILENAME = "openclaw.json";
const STATE_DIRNAME = ".openclaw";

export function resolveStateDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.OPENCLAW_STATE_DIR?.trim();
  if (override) return path.resolve(override);
  return path.join(os.homedir(), STATE_DIRNAME);
}

export function resolveConfigPath(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.OPENCLAW_CONFIG_PATH?.trim();
  if (override) return path.resolve(override);
  return path.join(resolveStateDir(env), CONFIG_FILENAME);
}

export function resolveCredentialsDir(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.OPENCLAW_OAUTH_DIR?.trim();
  if (override) return path.resolve(override);
  return path.join(resolveStateDir(env), "credentials");
}

export function resolveSkillsStorePath(env: NodeJS.ProcessEnv = process.env): string {
  const override = env.OPENCLAW_SKILLS_STORE?.trim();
  if (override) return path.resolve(override);
  return path.join(resolveStateDir(env), "skills", "store.json");
}
