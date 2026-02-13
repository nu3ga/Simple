import fs from "node:fs";
import path from "node:path";
import JSON5 from "json5";
import { DEFAULT_GATEWAY_PORT, resolveConfigPath } from "./paths.js";

export type GatewayAuthConfig = {
  token?: string;
};

export type GatewayConfig = {
  port?: number;
  bind?: "loopback" | "all";
  auth?: GatewayAuthConfig;
  controlUi?: { allowInsecureAuth?: boolean };
};

export type ChannelsConfig = {
  dmPolicy?: "pairing" | "allowlist" | "open" | "disabled";
};

export type OpenClawConfig = {
  gateway?: GatewayConfig;
  channels?: ChannelsConfig;
};

export function loadConfig(env: NodeJS.ProcessEnv = process.env): OpenClawConfig {
  const configPath = resolveConfigPath(env);
  if (!fs.existsSync(configPath)) {
    return {
      gateway: {
        port: DEFAULT_GATEWAY_PORT,
        bind: "loopback",
        auth: { token: env.OPENCLAW_GATEWAY_TOKEN },
      },
      channels: { dmPolicy: "pairing" },
    };
  }
  const raw = fs.readFileSync(configPath, "utf8");
  const parsed = JSON5.parse(raw) as OpenClawConfig;
  return parsed;
}

export function resolveGatewayPort(cfg: OpenClawConfig, env: NodeJS.ProcessEnv = process.env): number {
  const envPort = env.OPENCLAW_GATEWAY_PORT ? Number.parseInt(env.OPENCLAW_GATEWAY_PORT, 10) : undefined;
  return envPort && Number.isFinite(envPort) ? envPort : cfg.gateway?.port ?? DEFAULT_GATEWAY_PORT;
}

export function resolveGatewayBind(cfg: OpenClawConfig): string {
  const bind = cfg.gateway?.bind ?? "loopback";
  return bind === "loopback" ? "127.0.0.1" : "0.0.0.0";
}

export function resolveGatewayToken(cfg: OpenClawConfig, env: NodeJS.ProcessEnv = process.env): string | undefined {
  return cfg.gateway?.auth?.token ?? env.OPENCLAW_GATEWAY_TOKEN;
}
