import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { SkillManifest, SkillVersion, RiskLevel } from "./types.js";

export type ScanResult = {
  skillId: string;
  version: string;
  manifest: SkillManifest;
  contentHash: string;
  signatureStatus: "none" | "invalid" | "valid";
  scan: SkillVersion["scan"];
};

function slugify(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function hashBuffer(buf: Buffer) {
  return crypto.createHash("sha256").update(buf).digest("hex");
}

function readAllFiles(dir: string): string[] {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];
  for (const entry of entries) {
    if (entry.name === "node_modules" || entry.name.startsWith(".")) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) files.push(...readAllFiles(full));
    if (entry.isFile()) files.push(full);
  }
  return files;
}

function computeDirectoryHash(dir: string): string {
  const files = readAllFiles(dir).sort();
  const hash = crypto.createHash("sha256");
  for (const file of files) {
    hash.update(file);
    hash.update(fs.readFileSync(file));
  }
  return hash.digest("hex");
}

function deriveRisk(scopes: string[]): { level: RiskLevel; signals: string[] } {
  const signals: string[] = [];
  const hasNetwork = scopes.some((s) => s.includes("net") || s.includes("http"));
  const hasFs = scopes.some((s) => s.includes("fs") || s.includes("file"));
  const hasShell = scopes.some((s) => s.includes("shell") || s.includes("exec") || s.includes("command"));
  if (hasNetwork) signals.push("network");
  if (hasFs) signals.push("filesystem");
  if (hasShell) signals.push("shell");

  if (hasShell) return { level: "high", signals };
  if (hasNetwork || hasFs) return { level: "medium", signals };
  return { level: "low", signals };
}

export function scanLocalSkill(sourceRef: string, version: string): ScanResult {
  const manifestPath = path.join(sourceRef, "skill.json");
  if (!fs.existsSync(manifestPath)) {
    throw new Error("skill_manifest_missing");
  }
  const manifest = JSON.parse(fs.readFileSync(manifestPath, "utf8")) as SkillManifest;
  const manifestValid = Boolean(manifest?.name);
  const contentHash = computeDirectoryHash(sourceRef);
  const signaturePath = path.join(sourceRef, "signature.json");
  const hasSignature = fs.existsSync(signaturePath);
  const signatureStatus: "none" | "invalid" | "valid" = hasSignature ? "invalid" : "none";

  const scopeList = (manifest.scopes ?? []).map((s) => s.scope);
  const risk = deriveRisk(scopeList);

  const scan: SkillVersion["scan"] = {
    state: "scanned",
    checks: {
      manifestValid,
      hasSignature,
      staticFindings: risk.signals,
    },
    risk: {
      level: risk.level,
      note: "Heuristic only",
      signals: risk.signals,
    },
    scannedAt: new Date().toISOString(),
    staticOnly: true,
  };

  return {
    skillId: `skill:${slugify(manifest.name || crypto.randomUUID())}`,
    version,
    manifest,
    contentHash: `sha256:${contentHash}`,
    signatureStatus,
    scan,
  };
}
