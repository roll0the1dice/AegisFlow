import { SYSTEM_CONFIG_KEY } from "@/constants/storage";
import { buildDefaultSystemConfig } from "@/constants/system";
import type { DnsConfig, NetworkInterface, RouteEntry, SystemConfigData, SystemSettings, TaskSettings } from "@/types";

function loadRaw(): SystemConfigData {
  try {
    const data = JSON.parse(localStorage.getItem(SYSTEM_CONFIG_KEY) || "null");
    if (!data || typeof data !== "object") {
      const seeded = buildDefaultSystemConfig();
      localStorage.setItem(SYSTEM_CONFIG_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const defaults = buildDefaultSystemConfig();
    return {
      interfaces: Array.isArray(data.interfaces) ? data.interfaces : defaults.interfaces,
      dns: { ...defaults.dns, ...(data.dns || {}) },
      hosts: typeof data.hosts === "string" ? data.hosts : defaults.hosts,
      routes: Array.isArray(data.routes) ? data.routes : defaults.routes,
      system: { ...defaults.system, ...(data.system || {}) },
      task: { ...defaults.task, ...(data.task || {}) },
    };
  } catch {
    const seeded = buildDefaultSystemConfig();
    localStorage.setItem(SYSTEM_CONFIG_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(data: SystemConfigData): void {
  localStorage.setItem(SYSTEM_CONFIG_KEY, JSON.stringify(data));
}

export function loadSystemConfig(): SystemConfigData {
  return loadRaw();
}

export function saveSystemConfig(data: SystemConfigData): void {
  saveRaw(data);
}

export function updateNetworkInterface(item: NetworkInterface): SystemConfigData {
  const config = loadRaw();
  config.interfaces = config.interfaces.map((row) => (row.id === item.id ? item : row));
  saveRaw(config);
  return config;
}

export function resetNetworkInterface(id: string): SystemConfigData {
  const config = loadRaw();
  const defaults = buildDefaultSystemConfig();
  const fallback = defaults.interfaces.find((item) => item.id === id);
  if (fallback) {
    config.interfaces = config.interfaces.map((row) => (row.id === id ? { ...fallback } : row));
    saveRaw(config);
  }
  return config;
}

export function saveDnsConfig(dns: DnsConfig): SystemConfigData {
  const config = loadRaw();
  config.dns = dns;
  saveRaw(config);
  return config;
}

export function saveHostsConfig(hosts: string): SystemConfigData {
  const config = loadRaw();
  config.hosts = hosts;
  saveRaw(config);
  return config;
}

export function saveRoutes(routes: RouteEntry[]): SystemConfigData {
  const config = loadRaw();
  config.routes = routes;
  saveRaw(config);
  return config;
}

export function saveSystemSettings(system: SystemSettings): SystemConfigData {
  const config = loadRaw();
  config.system = system;
  saveRaw(config);
  return config;
}

export function saveTaskSettings(task: TaskSettings): SystemConfigData {
  const config = loadRaw();
  config.task = task;
  saveRaw(config);
  return config;
}
