import { SYSTEM_SERVICE_KEY } from "@/constants/storage";
import { buildDefaultSystemService } from "@/constants/system-service";
import type { DiagnosisResult, ImmediateUpgradeOptions, ScheduledUpgradeSettings, SystemServiceData, UpgradeHistoryItem } from "@/types";

function loadRaw(): SystemServiceData {
  try {
    const data = JSON.parse(localStorage.getItem(SYSTEM_SERVICE_KEY) || "null");
    if (!data || typeof data !== "object") {
      const seeded = buildDefaultSystemService();
      localStorage.setItem(SYSTEM_SERVICE_KEY, JSON.stringify(seeded));
      return seeded;
    }
    const defaults = buildDefaultSystemService();
    return {
      scheduled: { ...defaults.scheduled, ...(data.scheduled || {}) },
      immediate: { ...defaults.immediate, ...(data.immediate || {}) },
      availableUpdates: typeof data.availableUpdates === "number" ? data.availableUpdates : defaults.availableUpdates,
      lastCheckAt: typeof data.lastCheckAt === "string" ? data.lastCheckAt : defaults.lastCheckAt,
      history: Array.isArray(data.history) ? data.history : defaults.history,
    };
  } catch {
    const seeded = buildDefaultSystemService();
    localStorage.setItem(SYSTEM_SERVICE_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(data: SystemServiceData): void {
  localStorage.setItem(SYSTEM_SERVICE_KEY, JSON.stringify(data));
}

export function loadSystemService(): SystemServiceData {
  return loadRaw();
}

export function saveScheduledUpgrade(scheduled: ScheduledUpgradeSettings): SystemServiceData {
  const data = loadRaw();
  data.scheduled = scheduled;
  saveRaw(data);
  return data;
}

export function saveImmediateOptions(immediate: ImmediateUpgradeOptions): SystemServiceData {
  const data = loadRaw();
  data.immediate = immediate;
  saveRaw(data);
  return data;
}

export function checkForUpdates(immediate: ImmediateUpgradeOptions): SystemServiceData {
  const data = loadRaw();
  const selected = [
    immediate.systemPackage,
    immediate.systemPlugin,
    immediate.webPlugin,
    immediate.assetFingerprint,
  ].filter(Boolean).length;
  data.immediate = immediate;
  data.availableUpdates = selected > 0 ? Math.min(selected, 2) : 0;
  data.lastCheckAt = new Date().toLocaleString("zh-CN");
  saveRaw(data);
  return data;
}

export function runImmediateUpgrade(immediate: ImmediateUpgradeOptions): { data: SystemServiceData; applied: number } {
  const data = loadRaw();
  const now = new Date().toLocaleString("zh-CN");
  const entries: Omit<UpgradeHistoryItem, "id">[] = [];
  if (immediate.systemPackage) {
    entries.push({ title: "系统包", version: "6.0R04F04SP2", time: now, status: "success" });
  }
  if (immediate.systemPlugin) {
    entries.push({ title: "系统插件包", version: "2024.06.01", time: now, status: "success" });
  }
  if (immediate.webPlugin) {
    entries.push({ title: "Web 插件包", version: "2024.06.01", time: now, status: "success" });
  }
  if (immediate.assetFingerprint) {
    entries.push({ title: "资产指纹升级包", version: "2024.06.01", time: now, status: "success" });
  }
  const newHistory = entries.map((item, index) => ({
    ...item,
    id: `upg-${Date.now()}-${index}`,
  }));
  data.history = [...newHistory, ...data.history].slice(0, 20);
  data.immediate = immediate;
  data.availableUpdates = 0;
  data.lastCheckAt = now;
  saveRaw(data);
  return { data, applied: newHistory.length };
}

export function runDiagnosis(): DiagnosisResult[] {
  const now = new Date().toLocaleString("zh-CN");
  return [
    { id: "d1", name: "升级服务器连通性", status: "ok", message: "update.nsfocus.com 可达", checkedAt: now },
    { id: "d2", name: "DNS 解析", status: "ok", message: "DNS 解析正常", checkedAt: now },
    { id: "d3", name: "磁盘空间", status: "ok", message: "可用空间充足（> 10GB）", checkedAt: now },
    { id: "d4", name: "扫描引擎状态", status: "ok", message: "引擎容器运行正常", checkedAt: now },
    { id: "d5", name: "HTTP 代理", status: "warn", message: "未配置 HTTP 代理", checkedAt: now },
  ];
}

export function runMaintenanceAction(action: string): string {
  const map: Record<string, string> = {
    temp: "已清理临时文件（模拟）。",
    logs: "已清理 30 天前的扫描日志（模拟）。",
    index: "索引重建任务已提交（模拟）。",
    restart: "网关服务重启指令已发送（模拟）。",
  };
  return map[action] || "操作已完成。";
}
