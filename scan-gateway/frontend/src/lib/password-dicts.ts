import { PASSWORD_DICTS_KEY } from "@/constants/storage";
import { countPasswordEntries, DEFAULT_PASSWORD_DICTS } from "@/constants/policy-items";
import type { PasswordDictionary } from "@/types";

function seedDefaults(): PasswordDictionary[] {
  const now = new Date().toISOString();
  return DEFAULT_PASSWORD_DICTS.map((item, index) => ({
    ...item,
    id: `pwd-default-${index}`,
    wordCount: countPasswordEntries(item.entries),
    updatedAt: now,
  }));
}

function loadRaw(): PasswordDictionary[] {
  try {
    const data = JSON.parse(localStorage.getItem(PASSWORD_DICTS_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(PASSWORD_DICTS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(PASSWORD_DICTS_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: PasswordDictionary[]): void {
  localStorage.setItem(PASSWORD_DICTS_KEY, JSON.stringify(items));
}

export function listPasswordDicts(): PasswordDictionary[] {
  return loadRaw().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export function filterPasswordDicts(items: PasswordDictionary[], category: string, query: string): PasswordDictionary[] {
  let result = items;
  if (category && category !== "全部") {
    result = result.filter((item) => item.category === category);
  }
  const q = query.trim().toLowerCase();
  if (!q) return result;
  return result.filter((item) =>
    [item.name, item.description, item.category].join(" ").toLowerCase().includes(q),
  );
}

export function upsertPasswordDict(
  input: Omit<PasswordDictionary, "id" | "updatedAt" | "wordCount" | "builtin"> & { id?: string; builtin?: boolean },
): PasswordDictionary {
  const items = loadRaw();
  const entries = input.entries.trim();
  const record: PasswordDictionary = {
    id: input.id || `pwd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: input.category,
    name: input.name.trim(),
    description: input.description.trim(),
    entries,
    wordCount: countPasswordEntries(entries),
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

export function copyPasswordDict(id: string): PasswordDictionary | null {
  const items = loadRaw();
  const source = items.find((item) => item.id === id);
  if (!source) return null;
  const copy: PasswordDictionary = {
    ...source,
    id: `pwd-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (副本)`,
    builtin: false,
    updatedAt: new Date().toISOString(),
  };
  items.push(copy);
  saveRaw(items);
  return copy;
}

export function deletePasswordDict(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}

export function deletePasswordDicts(ids: string[]): number {
  const items = loadRaw();
  const idSet = new Set(ids);
  const next = items.filter((item) => !idSet.has(item.id) || item.builtin);
  const removed = items.length - next.length;
  if (removed > 0) saveRaw(next);
  return removed;
}

export function parsePasswordDictText(text: string): { name: string; entries: string }[] {
  const blocks = text.split(/\n(?=#)/);
  if (blocks.length > 1) {
    return blocks
      .map((block) => {
        const lines = block.trim().split(/\r?\n/);
        const header = lines[0]?.replace(/^#\s*/, "").trim() || "导入字典";
        const entries = lines.slice(1).join("\n").trim();
        return entries ? { name: header, entries } : null;
      })
      .filter((item): item is { name: string; entries: string } => Boolean(item));
  }
  const entries = text.trim();
  if (!entries) return [];
  return [{ name: `导入字典 ${new Date().toLocaleString("zh-CN")}`, entries }];
}

export function downloadPasswordDictTemplate(): void {
  const content = "# 示例字典名称\n123456\npassword\nadmin\n";
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "password_dict_template.txt";
  a.click();
  URL.revokeObjectURL(url);
}

export function exportPasswordDict(item: PasswordDictionary): void {
  const content = `# ${item.name}\n${item.entries}\n`;
  const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${item.name.replace(/[^\w\u4e00-\u9fff-]+/g, "_")}.txt`;
  a.click();
  URL.revokeObjectURL(url);
}
