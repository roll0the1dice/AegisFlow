import type { SystemServiceData, UpgradeHistoryItem } from "@/types";

export const UPGRADE_CYCLE_OPTIONS: { value: SystemServiceData["scheduled"]["cycle"]; label: string }[] = [
  { value: "daily", label: "每天一次" },
  { value: "weekly", label: "每周一次" },
  { value: "monthly", label: "每月一次" },
];

export const DEFAULT_UPGRADE_HISTORY: Omit<UpgradeHistoryItem, "id">[] = [
  {
    title: "系统插件包",
    version: "6.0R04F04SP1",
    time: "2024-05-18 02:15:00",
    status: "success",
  },
  {
    title: "Web 插件包",
    version: "2024.05.12",
    time: "2024-05-12 02:15:00",
    status: "success",
  },
  {
    title: "系统包",
    version: "6.0R04F04",
    time: "2024-04-01 02:15:00",
    status: "success",
  },
];

export function buildDefaultSystemService(): SystemServiceData {
  return {
    scheduled: {
      upgradeUrl: "http://update.nsfocus.com",
      cycle: "daily",
      updateTime: "23:23",
      installMode: "auto",
      useHttpProxy: false,
    },
    immediate: {
      systemPackage: true,
      systemPlugin: true,
      webPlugin: true,
      assetFingerprint: false,
    },
    availableUpdates: 2,
    lastCheckAt: new Date().toLocaleString("zh-CN"),
    history: DEFAULT_UPGRADE_HISTORY.map((item, index) => ({
      ...item,
      id: `upg-hist-${index}`,
    })),
  };
}

export const PACKAGE_TYPE_LABELS: { key: keyof SystemServiceData["immediate"]; label: string }[] = [
  { key: "systemPackage", label: "系统包" },
  { key: "systemPlugin", label: "系统插件包" },
  { key: "webPlugin", label: "Web 插件包" },
  { key: "assetFingerprint", label: "资产指纹升级包" },
];
