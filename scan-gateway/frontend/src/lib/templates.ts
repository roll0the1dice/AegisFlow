import { POLICY_TEMPLATES_KEY } from "@/constants/storage";
import {
  DEFAULT_ASSET_LIBRARY_ITEMS,
  DEFAULT_ASSET_TAG_TEMPLATES,
  DEFAULT_VULN_TEMPLATES,
} from "@/constants/templates";
import type { PolicyTemplate, TemplateKind } from "@/types";

function seedDefaults(): PolicyTemplate[] {
  const now = new Date().toISOString();
  const all = [...DEFAULT_VULN_TEMPLATES, ...DEFAULT_ASSET_TAG_TEMPLATES, ...DEFAULT_ASSET_LIBRARY_ITEMS];
  return all.map((item, index) => ({
    ...item,
    id: `tpl-default-${index}`,
    updatedAt: now,
  }));
}

function loadRaw(): PolicyTemplate[] {
  try {
    const data = JSON.parse(localStorage.getItem(POLICY_TEMPLATES_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(POLICY_TEMPLATES_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(POLICY_TEMPLATES_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: PolicyTemplate[]): void {
  localStorage.setItem(POLICY_TEMPLATES_KEY, JSON.stringify(items));
}

export function listTemplates(kind: TemplateKind): PolicyTemplate[] {
  return loadRaw()
    .filter((item) => item.kind === kind)
    .sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export function filterTemplates(
  items: PolicyTemplate[],
  category: string,
  query: string,
): PolicyTemplate[] {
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

export function upsertTemplate(
  input: Omit<PolicyTemplate, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean },
): PolicyTemplate {
  const items = loadRaw();
  const record: PolicyTemplate = {
    id: input.id || `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    kind: input.kind,
    category: input.category,
    name: input.name.trim(),
    description: input.description.trim(),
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

export function copyTemplate(id: string): PolicyTemplate | null {
  const items = loadRaw();
  const source = items.find((item) => item.id === id);
  if (!source) return null;
  const copy: PolicyTemplate = {
    ...source,
    id: `tpl-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (副本)`,
    builtin: false,
    updatedAt: new Date().toISOString(),
  };
  items.push(copy);
  saveRaw(items);
  return copy;
}

export function deleteTemplate(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}

export function resetTemplatesToDefault(): void {
  saveRaw(seedDefaults());
}
