import { API_KEY_STORAGE } from "@/constants/storage";
import type { AppConfig, Scan, ScanReport, ReportRun } from "@/types";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getApiKey(): string {
  return sessionStorage.getItem(API_KEY_STORAGE) || "";
}

export function setApiKey(key: string): void {
  sessionStorage.setItem(API_KEY_STORAGE, key);
}

export function clearApiKey(): void {
  sessionStorage.removeItem(API_KEY_STORAGE);
}

function headers(): HeadersInit {
  const h: Record<string, string> = { "Content-Type": "application/json" };
  const key = getApiKey();
  if (key) h["X-API-Key"] = key;
  return h;
}

export async function api<T>(path: string, options: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new ApiError((data as { detail?: string }).detail || `请求失败 (${res.status})`, res.status);
  }
  return data as T;
}

export async function fetchReportHtml(scanId: string, { download = false } = {}): Promise<string> {
  const suffix = download ? "?download=1" : "";
  const res = await fetch(`/api/scans/${scanId}/report/html${suffix}`, { headers: headers() });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new ApiError((data as { detail?: string }).detail || `报告加载失败 (${res.status})`, res.status);
  }
  return res.text();
}

export const fetchConfig = () => api<AppConfig>("/api/config");
export const fetchScans = () => api<Scan[]>("/api/scans");
export const fetchReports = () => api<ReportRun[]>("/api/reports");
export const fetchScanReport = (scanId: string) => api<ScanReport>(`/api/scans/${scanId}/report`);
export const fetchScanLogs = (scanId: string) => api<{ logs: string }>(`/api/scans/${scanId}/logs`);

export function createScan(targets: string[], productName?: string) {
  const body: { targets: string[]; product_name?: string } = { targets };
  if (productName) body.product_name = productName;
  return api<Scan>("/api/scans", { method: "POST", body: JSON.stringify(body) });
}
