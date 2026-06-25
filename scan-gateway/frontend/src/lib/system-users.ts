import { SYSTEM_USERS_KEY } from "@/constants/storage";
import { DEFAULT_ADMIN_USERS } from "@/constants/system-users";
import type { AdminUser } from "@/types";

function seedDefaults(): AdminUser[] {
  const now = new Date().toISOString();
  return DEFAULT_ADMIN_USERS.map((item, index) => ({
    ...item,
    id: `admin-default-${index}`,
    updatedAt: now,
  }));
}

function loadRaw(): AdminUser[] {
  try {
    const data = JSON.parse(localStorage.getItem(SYSTEM_USERS_KEY) || "null");
    if (!Array.isArray(data) || !data.length) {
      const seeded = seedDefaults();
      localStorage.setItem(SYSTEM_USERS_KEY, JSON.stringify(seeded));
      return seeded;
    }
    return data;
  } catch {
    const seeded = seedDefaults();
    localStorage.setItem(SYSTEM_USERS_KEY, JSON.stringify(seeded));
    return seeded;
  }
}

function saveRaw(items: AdminUser[]): void {
  localStorage.setItem(SYSTEM_USERS_KEY, JSON.stringify(items));
}

export function listAdminUsers(): AdminUser[] {
  return loadRaw().sort((a, b) => a.account.localeCompare(b.account, "zh-CN"));
}

export function filterAdminUsers(items: AdminUser[], query: string): AdminUser[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) =>
    [item.account, item.displayName, item.role].join(" ").toLowerCase().includes(q),
  );
}

export function upsertAdminUser(
  input: Omit<AdminUser, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean },
): AdminUser {
  const items = loadRaw();
  const record: AdminUser = {
    id: input.id || `admin-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    account: input.account.trim(),
    displayName: input.displayName.trim(),
    role: input.role,
    status: input.status,
    builtin: input.builtin ?? false,
    updatedAt: new Date().toISOString(),
  };

  if (!input.id && items.some((item) => item.account === record.account)) {
    throw new Error("管理员账号已存在。");
  }

  const index = items.findIndex((item) => item.id === record.id);
  if (index >= 0) {
    record.builtin = items[index].builtin;
    record.account = items[index].builtin && items[index].account === "admin" ? "admin" : record.account;
    items[index] = record;
  } else {
    items.push(record);
  }
  saveRaw(items);
  return record;
}

export function deleteAdminUser(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || target.builtin) return false;
  saveRaw(items.filter((item) => item.id !== id));
  return true;
}

export function resetAdminPassword(id: string): boolean {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target) return false;
  target.updatedAt = new Date().toISOString();
  saveRaw(items);
  return true;
}

export function toggleAdminStatus(id: string): AdminUser | null {
  const items = loadRaw();
  const target = items.find((item) => item.id === id);
  if (!target || (target.builtin && target.account === "admin")) return null;
  target.status = target.status === "active" ? "disabled" : "active";
  target.updatedAt = new Date().toISOString();
  saveRaw(items);
  return target;
}
