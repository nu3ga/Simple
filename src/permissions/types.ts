export type PermissionScope = {
  scope: string;
  rationale: string;
  risk: "low" | "medium" | "high";
};

export type PermissionSubject =
  | { kind: "skill"; skillId: string; version: string }
  | { kind: "agent"; agentId: string }
  | { kind: "workspace"; workspaceId: string };

export type PermissionGrant = {
  id: string;
  subject: PermissionSubject;
  decision: "allow" | "deny" | "allow_once";
  scopes: PermissionScope[];
  expiresAt: string | null;
  remainingUses: number | null;
  consumedAt: string | null;
  createdAt: string;
};

export type PermissionRequest = {
  id: string;
  subject: PermissionSubject;
  scopes: PermissionScope[];
  action: string;
  rationale: string;
  status: "pending" | "allowed" | "denied";
  correlationId?: string;
  createdAt: string;
};

export type PermissionPolicy = {
  id: string;
  subject: PermissionSubject;
  decision: "allow" | "deny" | "allow_once";
  scopes: PermissionScope[];
  expiresAt: string | null;
  remainingUses?: number | null;
  consumedAt?: string | null;
  createdAt: string;
};

export type PermissionStoreData = {
  grants: PermissionGrant[];
  requests: PermissionRequest[];
  policies: PermissionPolicy[];
};
