import crypto from "node:crypto";
import { resolveSkillsStorePath } from "../config/paths.js";
import { readJsonFile, writeJsonFile } from "../utils/fs.js";
import { Skill, SkillInstall, SkillStoreData, SkillVersion } from "./types.js";
import { PermissionStoreData } from "../permissions/types.js";

const storePath = resolveSkillsStorePath();

type RootStore = SkillStoreData & { permissions?: PermissionStoreData };

function readStore(): RootStore {
  return readJsonFile<RootStore>(storePath, {
    skills: [],
    versions: [],
    installs: [],
    permissions: { grants: [], requests: [], policies: [] },
  });
}

function writeStore(store: RootStore) {
  writeJsonFile(storePath, store);
}

export function listSkills(): SkillStoreData {
  const store = readStore();
  return { skills: store.skills, versions: store.versions, installs: store.installs };
}

export function upsertSkillVersion(skill: Skill, version: SkillVersion) {
  const store = readStore();
  const existing = store.skills.find((s) => s.id === skill.id);
  if (existing) {
    existing.latestVersion = version.version;
    if (!existing.versions.includes(version.version)) existing.versions.push(version.version);
  } else {
    store.skills.push({ ...skill, versions: [version.version], latestVersion: version.version });
  }
  store.versions = store.versions.filter(
    (v) => !(v.skillId === version.skillId && v.version === version.version),
  );
  store.versions.push(version);
  writeStore(store);
}

export function createInstall(input: {
  skillId: string;
  version: string;
  sandbox: SkillInstall["sandbox"];
  contentHash: string;
  provenance: SkillInstall["provenance"];
  permissionGrantId: string;
}): SkillInstall {
  const now = new Date().toISOString();
  const install: SkillInstall = {
    id: `install:${crypto.randomUUID()}`,
    skillId: input.skillId,
    version: input.version,
    state: "installed",
    sandbox: input.sandbox,
    createdAt: now,
    updatedAt: now,
    installedAt: now,
    disabledAt: null,
    removedAt: null,
    contentHash: input.contentHash,
    provenance: input.provenance,
    permissionGrantId: input.permissionGrantId,
  };
  const store = readStore();
  store.installs.unshift(install);
  writeStore(store);
  return install;
}

export function disableInstall(installId: string): SkillInstall | null {
  const store = readStore();
  const install = store.installs.find((i) => i.id === installId);
  if (!install) return null;
  install.state = "disabled";
  install.updatedAt = new Date().toISOString();
  install.disabledAt = install.updatedAt;
  writeStore(store);
  return install;
}

export function removeInstall(installId: string): SkillInstall | null {
  const store = readStore();
  const install = store.installs.find((i) => i.id === installId);
  if (!install) return null;
  install.state = "removed";
  install.updatedAt = new Date().toISOString();
  install.removedAt = install.updatedAt;
  writeStore(store);
  return install;
}

export function findVersion(skillId: string, version: string): SkillVersion | undefined {
  const store = readStore();
  return store.versions.find((v) => v.skillId === skillId && v.version === version);
}
