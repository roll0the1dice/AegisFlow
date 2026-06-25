import type { Scan, ScanStatus } from "@/types";

export function formatTime(iso?: string): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("zh-CN");
  } catch {
    return iso;
  }
}

export function formatDateInput(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function statusLabel(status: ScanStatus | string): string {
  const map: Record<string, string> = {
    running: "运行中",
    succeeded: "已完成",
    failed: "失败",
    queued: "排队中",
  };
  return map[status] || status;
}

export function taskName(scan: Scan): string {
  const targets = scan.targets || [];
  if (!targets.length) return "扫描任务";
  const first = targets[0];
  const suffix = targets.length > 1 ? ` 等${targets.length}个目标` : "";
  return `扫描 [${first}]${suffix}`;
}

export function taskTypeLabel(): string {
  return "评估任务";
}

export function formatDuration(startIso?: string, endIso?: string): string {
  if (!startIso || !endIso) return "";
  const ms = new Date(endIso).getTime() - new Date(startIso).getTime();
  if (!Number.isFinite(ms) || ms < 0) return "";
  const sec = Math.floor(ms / 1000);
  if (sec < 60) return `耗时 ${sec}秒`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem ? `耗时 ${min}分${rem}秒` : `耗时 ${min}分`;
}

export function canViewReport(status: string): boolean {
  return status === "succeeded" || status === "failed";
}

export function reportListName(scan: Scan): string {
  const shortId = String(scan.id).slice(0, 8);
  const target = (scan.targets || [])[0] || "未知目标";
  return `${shortId}_扫描任务[${target}]`;
}

export function dayKey(iso?: string): string {
  if (!iso) return "";
  try {
    return new Date(iso).toISOString().slice(0, 10);
  } catch {
    return "";
  }
}
