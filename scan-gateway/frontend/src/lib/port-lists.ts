import { PORT_LISTS_KEY } from "@/constants/storage";
import { countPorts, DEFAULT_PORT_LISTS } from "@/constants/policy-items";
import type { PortListProfile } from "@/types";

function seedDefaults(): PortListProfile[] {
  const now = new Date().toISOString();
  return DEFAULT_PORT_LISTS.map((item, index) => ({
    ...item,
    id: `port-default-${index}`,
    portCount: countPorts(item.ports),
    updatedAt: now,
  }));
}

function loadRaw(): PortListProfile[] {
  try {
    const data = JSON.parse(localStorage.getItem(PORT_LISTS_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(PORT_LISTS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(PORT_LISTS_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: PortListProfile[]): void {
  localStorage.setItem(PORT_LISTS_KEY, JSON.stringify(items));
}

export function listPortLists(): PortListProfile[] {
  return loadRaw().sort((a, b) => a.name.localeCompare(b.name, "zh-CN"));
}

export function filterPortLists(items: PortListProfile[], category: string, query: string): PortListProfile[] {
  let result = items;
  if (category && category !== "全部") {
    result = result.filter((item) => item.category === category);
  }
  const q = query.trim().toLowerCase();
  if (!q) return result;
  return result.filter((item) =>
    [item.name, item.description, item.category, item.ports].join(" ").toLowerCase().includes(q),
  );
}

export function upsertPortList(
  input: Omit<PortListProfile, "id" | "updatedAt" | "portCount" | "builtin"> & { id?: string; builtin?: boolean },
): PortListProfile {
  const items = loadRaw();
  const ports = input.ports.trim();
  const record: PortListProfile = {
    id: input.id || `port-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    category: input.category,
    name: input.name.trim(),
    description: input.description.trim(),
    ports,
    portCount: countPorts(ports),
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

export function copyPortList(id: string): PortListProfile | null {
  const items = loadRaw();
  const source = items.find((item) => item.id === id);
  if (!source) return null;
  const copy: PortListProfile = {
    ...source,
    id: `port-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    name: `${source.name} (副本)`,
    builtin: false,
    updatedAt: new Date().toISOString(),
  };
  items.push(copy);
  saveRaw(items);
  return copy;
}

export function deletePortList(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}
