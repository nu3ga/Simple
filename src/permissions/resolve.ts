import { PermissionScope, PermissionPolicy } from "./types.js";

export type EffectivePolicy = {
  decision: "allow" | "deny" | "allow_once" | "none";
  source: "workspace" | "agent" | "skill" | "none";
  reason: string;
  expiresAt: string | null;
  remainingUses: number | null;
};

export type EffectiveAccess = {
  result: "Allowed" | "Denied" | "Allowed once";
  reason: string;
  source: "workspace" | "agent" | "skill" | "none";
  expiresAt: string | null;
  remainingUses: number | null;
};

export function resolveEffectivePolicy(policies: PermissionPolicy[]): EffectivePolicy {
  const workspace = policies.find((p) => p.subject.kind === "workspace");
  if (workspace) {
    return {
      decision: workspace.decision,
      source: "workspace",
      reason: workspace.decision === "deny" ? "Blocked by workspace policy." : "Allowed by workspace policy.",
      expiresAt: workspace.expiresAt,
      remainingUses: workspace.remainingUses ?? null,
    };
  }
  const agent = policies.find((p) => p.subject.kind === "agent");
  if (agent) {
    return {
      decision: agent.decision,
      source: "agent",
      reason: agent.decision === "deny" ? "Blocked by agent policy." : "Allowed by agent policy.",
      expiresAt: agent.expiresAt,
      remainingUses: agent.remainingUses ?? null,
    };
  }
  const skill = policies.find((p) => p.subject.kind === "skill");
  if (skill) {
    return {
      decision: skill.decision,
      source: "skill",
      reason: skill.decision === "deny" ? "Blocked by skill policy." : "Allowed by skill policy.",
      expiresAt: skill.expiresAt,
      remainingUses: skill.remainingUses ?? null,
    };
  }
  return {
    decision: "none",
    source: "none",
    reason: "No explicit policy found — using safe default.",
    expiresAt: null,
    remainingUses: null,
  };
}

export function resolveEffectiveAccess(input: {
  policies: PermissionPolicy[];
  selectedScopes: string[];
  allowOnceSelected: boolean;
  expiry: string | null;
}): EffectiveAccess {
  if (input.selectedScopes.length === 0) {
    return {
      result: "Denied",
      reason: "No explicit policy found — using safe default.",
      source: "none",
      expiresAt: null,
      remainingUses: null,
    };
  }
  const effective = resolveEffectivePolicy(input.policies);
  if (effective.decision === "deny") {
    return {
      result: "Denied",
      reason: effective.reason,
      source: effective.source,
      expiresAt: null,
      remainingUses: null,
    };
  }
  if (effective.decision === "allow_once" || input.allowOnceSelected) {
    const remaining = effective.remainingUses ?? 1;
    if (remaining <= 0) {
      return {
        result: "Denied",
        reason: effective.source === "none" ? "No explicit policy found — using safe default." : effective.reason,
        source: effective.source,
        expiresAt: null,
        remainingUses: 0,
      };
    }
    return {
      result: "Allowed once",
      reason: effective.source === "none" ? "No explicit policy found — using safe default." : effective.reason,
      source: effective.source,
      expiresAt: input.expiry ?? effective.expiresAt,
      remainingUses: remaining,
    };
  }
  return {
    result: "Allowed",
    reason: effective.reason,
    source: effective.source,
    expiresAt: input.expiry ?? effective.expiresAt,
    remainingUses: null,
  };
}

export function requiresHighImpactConfirm(scopes: PermissionScope[], selected: string[]) {
  const high = scopes.filter((s) => s.risk === "high").map((s) => s.scope);
  return selected.some((s) => high.includes(s));
}

export function isHighImpact(scope: PermissionScope) {
  return scope.risk === "high";
}
