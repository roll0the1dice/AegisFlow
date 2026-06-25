import { REPORT_TEMPLATES_KEY } from "@/constants/storage";
import { DEFAULT_REPORT_TEMPLATES } from "@/constants/policy-items";
import type { ReportTemplateItem } from "@/types";

function seedDefaults(): ReportTemplateItem[] {
  const now = new Date().toISOString();
  return DEFAULT_REPORT_TEMPLATES.map((item, index) => ({
    ...item,
    id: `rpt-default-${index}`,
    updatedAt: now,
  }));
}

function loadRaw(): ReportTemplateItem[] {
  try {
    const data = JSON.parse(localStorage.getItem(REPORT_TEMPLATES_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(REPORT_TEMPLATES_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(REPORT_TEMPLATES_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: ReportTemplateItem[]): void {
  localStorage.setItem(REPORT_TEMPLATES_KEY, JSON.stringify(items));
}

export function listReportTemplates(): ReportTemplateItem[] {
  return loadRaw().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export function filterReportTemplates(items: ReportTemplateItem[], category: string, query: string): ReportTemplateItem[] {
  let result = items;
  if (category && category !== "全部") {
    result = result.filter((item) => item.category === category);
  }
  const q = query.trim().toLowerCase();
  if (!q) return result;
  return result.filter((item) =>
    [item.name, item.description, item.category, item.format, item.sections.join(" ")].join(" ").toLowerCase().includes(q),
  );
}

export function upsertReportTemplate(
  input: Omit<ReportTemplateItem, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean },
): ReportTemplateItem {
  const items = loadRaw();
  const record: ReportTemplateItem = {
    id: input.id || `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: input.category,
    name: input.name.trim(),
    description: input.description.trim(),
    format: input.format,
    sections: input.sections,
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

export function copyReportTemplate(id: string): ReportTemplateItem | null {
  const items = loadRaw();
  const source = items.find((item) => item.id === id);
  if (!source) return null;
  const copy: ReportTemplateItem = {
    ...source,
    id: `rpt-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (副本)`,
    builtin: false,
    updatedAt: new Date().toISOString(),
  };
  items.push(copy);
  saveRaw(items);
  return copy;
}

export function deleteReportTemplate(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}
