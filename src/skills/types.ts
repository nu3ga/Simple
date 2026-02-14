export type RiskLevel = "low" | "medium" | "high";

export type Skill = {
  id: string;
  name: string;
  description?: string;
  author?: string;
  versions: string[];
  latestVersion?: string;
  sourceType: "local" | "registry";
  sourceRef: string;
};

export type SkillScope = {
  scope: string;
  rationale: string;
  risk: RiskLevel;
};

export type SkillManifest = {
  name: string;
  description?: string;
  entry?: string;
  scopes?: SkillScope[];
};

export type SkillVersion = {
  skillId: string;
  version: string;
  manifest: SkillManifest;
  contentHash: string;
  signatureStatus: "none" | "invalid" | "valid";
  scan: {
    state: "draft" | "scanned";
    checks: {
      manifestValid: boolean;
      hasSignature: boolean;
      staticFindings: string[];
    };
    risk: {
      level: RiskLevel;
      note: string;
      signals: string[];
    };
    scannedAt: string;
    staticOnly: true;
  };
};

export type SkillInstall = {
  id: string;
  skillId: string;
  version: string;
  state: "draft" | "scanned" | "permissioned" | "installed" | "disabled" | "removed";
  sandbox: "strict" | "standard" | "dev";
  createdAt: string;
  updatedAt: string;
  installedAt?: string;
  disabledAt?: string | null;
  removedAt?: string | null;
  contentHash: string;
  provenance: {
    sourceType: "local" | "registry";
    sourceRef: string;
    contentHash: string;
    signatureStatus: "none" | "invalid" | "valid";
  };
  permissionGrantId: string;
};

export type SkillStoreData = {
  skills: Skill[];
  versions: SkillVersion[];
  installs: SkillInstall[];
};
