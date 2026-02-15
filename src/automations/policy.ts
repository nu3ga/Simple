const HIGH_RISK_PREFIXES = ["exec.", "secrets."];

export function isHighRiskScope(scope: string) {
  return HIGH_RISK_PREFIXES.some((prefix) => scope.startsWith(prefix));
}

export function evaluateApprovalPolicy(policy: "always_ask" | "ask_high_risk" | "never_ask", scopes: string[]) {
  if (policy === "always_ask") return { requiresApproval: true, reason: "Policy requires approval" };
  if (policy === "ask_high_risk") {
    const hasHigh = scopes.some(isHighRiskScope);
    return { requiresApproval: hasHigh, reason: hasHigh ? "High-impact scopes requested" : "Low-risk scopes only" };
  }
  if (policy === "never_ask") {
    const hasHigh = scopes.some(isHighRiskScope);
    return { requiresApproval: hasHigh, reason: hasHigh ? "Never-ask not allowed for high-impact scopes" : "Allowed" };
  }
  return { requiresApproval: true, reason: "Unknown policy" };
}
