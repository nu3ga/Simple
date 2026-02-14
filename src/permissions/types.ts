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

export type PermissionStoreData = {
  grants: PermissionGrant[];
};
