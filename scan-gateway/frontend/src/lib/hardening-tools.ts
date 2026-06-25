import { HARDENING_TOOLS_KEY } from "@/constants/storage";
import { DEFAULT_HARDENING_TOOLS } from "@/constants/policy-items";
import type { HardeningTool } from "@/types";

function seedDefaults(): HardeningTool[] {
  const now = new Date().toISOString();
  return DEFAULT_HARDENING_TOOLS.map((item, index) => ({
    ...item,
    id: `hrd-default-${index}`,
    updatedAt: now,
  }));
}

function loadRaw(): HardeningTool[] {
  try {
    const data = JSON.parse(localStorage.getItem(HARDENING_TOOLS_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(HARDENING_TOOLS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(HARDENING_TOOLS_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: HardeningTool[]): void {
  localStorage.setItem(HARDENING_TOOLS_KEY, JSON.stringify(items));
}

export function listHardeningTools(): HardeningTool[] {
  return loadRaw().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export function filterHardeningTools(items: HardeningTool[], category: string, query: string): HardeningTool[] {
  let result = items;
  if (category && category !== "全部") {
    result = result.filter((item) => item.category === category);
  }
  const q = query.trim().toLowerCase();
  if (!q) return result;
  return result.filter((item) =>
    [item.name, item.description, item.category, item.platform, item.version].join(" ").toLowerCase().includes(q),
  );
}

export function upsertHardeningTool(
  input: Omit<HardeningTool, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean },
): HardeningTool {
  const items = loadRaw();
  const record: HardeningTool = {
    id: input.id || `hrd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: input.category,
    name: input.name.trim(),
    description: input.description.trim(),
    platform: input.platform.trim(),
    version: input.version.trim(),
    fileSize: input.fileSize?.trim(),
    builtin: input.builtin ?? false,
    updatedAt: new Date().toISOString(),
  };
  const index = items.findIndex((item) => item.id === record.id);
  if (index >= 0) {
    record.builtin = items[index].builtin;
    items[index] = record;
  } else {
    items.push(record);
  }
  saveRaw(items);
  return record;
}

export function copyHardeningTool(id: string): HardeningTool | null {
  const items = loadRaw();
  const source = items.find((item) => item.id === id);
  if (!source) return null;
  const copy: HardeningTool = {
    ...source,
    id: `hrd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (副本)`,
    builtin: false,
    updatedAt: new Date().toISOString(),
  };
  items.push(copy);
  saveRaw(items);
  return copy;
}

export function deleteHardeningTool(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}

export function downloadHardeningTool(item: HardeningTool): void {
  const content = [
    `# ${item.name}`,
    `平台: ${item.platform}`,
    `版本: ${item.version}`,
    "",
    item.description,
    "",
    "（此为离线加固工具占位包，实际环境请替换为真实脚本/工具。）",
  ].join("\n");
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${item.name.replace(/[^\w\u4e00-\u9fff-]+/g, "_")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}
