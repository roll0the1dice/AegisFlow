import { LINKAGE_CONFIG_KEY } from "@/constants/storage";
import { buildDefaultLinkageConfig } from "@/constants/linkage";
import type { AgentLinkageConfig, LinkageConfigData, SecurityCenterConfig } from "@/types";

function loadRaw(): LinkageConfigData {
  try {
    const data = JSON.parse(localStorage.getItem(LINKAGE_CONFIG_KEY) || "null");
    if (!data || typeof data !== "object") {
      const seeded = buildDefaultLinkageConfig();
      localStorage.setItem(LINKAGE_CONFIG_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const defaults = buildDefaultLinkageConfig();
    return {
      agent: { ...defaults.agent, ...(data.agent || {}) },
      security: { ...defaults.security, ...(data.security || {}) },
    };
  } catch {
    const seeded = buildDefaultLinkageConfig();
    localStorage.setItem(LINKAGE_CONFIG_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(data: LinkageConfigData): void {
  localStorage.setItem(LINKAGE_CONFIG_KEY, JSON.stringify(data));
}

export function loadLinkageConfig(): LinkageConfigData {
  return loadRaw();
}

export function saveAgentLinkage(agent: AgentLinkageConfig): LinkageConfigData {
  const data = loadRaw();
  data.agent = { ...agent, updatedAt: new Date().toISOString() };
  saveRaw(data);
  return data;
}

export function saveSecurityCenter(security: SecurityCenterConfig): LinkageConfigData {
  const data = loadRaw();
  data.security = { ...security, updatedAt: new Date().toISOString() };
  saveRaw(data);
  return data;
}
