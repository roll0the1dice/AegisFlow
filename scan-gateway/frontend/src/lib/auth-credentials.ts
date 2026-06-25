import { AUTH_CREDENTIALS_KEY } from "@/constants/storage";
import { defaultPortForProtocol } from "@/constants/auth";
import type { AuthCredential, LoginProtocol } from "@/types";

function loadRaw(): AuthCredential[] {
  try {
    const data = JSON.parse(localStorage.getItem(AUTH_CREDENTIALS_KEY) || "[]");
    return Array.isArray(data) ? data : [];
  } catch {
    return [];
  }
}

function saveRaw(items: AuthCredential[]): void {
  localStorage.setItem(AUTH_CREDENTIALS_KEY, JSON.stringify(items));
}

export function listCredentials(): AuthCredential[] {
  return loadRaw().sort((a, b) => a.ip.localeCompare(b.ip, "zh-CN"));
}

export function upsertCredential(
  input: Omit<AuthCredential, "id" | "updatedAt"> & { id?: string },
): AuthCredential {
  const items = loadRaw();
  const now = new Date().toISOString();
  const record: AuthCredential = {
    id: input.id || `cred-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ip: input.ip.trim(),
    protocol: input.protocol,
    port: input.port,
    username: input.username.trim(),
    password: input.password || "",
    remark: input.remark?.trim() || "",
    updatedAt: now,
  };

  const index = items.findIndex((item) => item.id === record.id);
  if (index >= 0) items[index] = record;
  else items.push(record);
  saveRaw(items);
  return record;
}

export function deleteCredentials(ids: string[]): void {
  const idSet = new Set(ids);
  saveRaw(loadRaw().filter((item) => !idSet.has(item.id)));
}

export function filterCredentials(items: AuthCredential[], query: string): AuthCredential[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) =>
    [item.ip, item.protocol, String(item.port), item.username, item.remark]
      .join(" ")
      .toLowerCase()
      .includes(q),
  );
}

function normalizeProtocol(value: string): LoginProtocol {
  const upper = value.trim().toUpperCase();
  const map: Record<string, LoginProtocol> = {
    SSH: "SSH",
    SMB: "SMB",
    RDP: "RDP",
    TELNET: "Telnet",
    HTTPS: "HTTPS",
    HTTP: "HTTP",
  };
  return map[upper] || "SSH";
}

export function parseCredentialCsv(text: string): Omit<AuthCredential, "id" | "updatedAt">[] {
  const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean);
  if (!lines.length) return [];

  const rows = lines.slice(1);
  const result: Omit<AuthCredential, "id" | "updatedAt">[] = [];

  for (const line of rows) {
    const parts = line.split(",").map((part) => part.trim());
    if (parts.length < 4) continue;
    const [ip, protocolRaw, portRaw, username, password = "", remark = ""] = parts;
    if (!ip || !username) continue;
    const protocol = normalizeProtocol(protocolRaw || "SSH");
    const port = Number(portRaw) || defaultPortForProtocol(protocol);
    result.push({ ip, protocol, port, username, password, remark });
  }

  return result;
}

export function downloadCredentialTemplate(): void {
  const blob = new Blob(
    ["IP,登录协议,登录端口,用户名,密码,备注\n192.168.1.10,SSH,22,admin,,\n"],
    { type: "text/csv;charset=utf-8" },
  );
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "auth-credentials-template.csv";
  link.click();
  URL.revokeObjectURL(url);
}
