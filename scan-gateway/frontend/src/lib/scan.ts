import type { Scan, ScanStatus } from "@/types";

export function progressPercent(
  status: ScanStatus,
  scanId: string,
  stageByScanId: Map<string, string>,
): number {
  if (status === "running" && scanId) {
    const stage = stageByScanId.get(String(scanId));
    if (stage) {
      const m = stage.match(/阶段\s*(\d)\/3/);
      if (m) return Math.min(Number(m[1]) * 33, 99);
    }
    return 33;
  }
  const map: Record<string, number> = { queued: 0, running: 33, succeeded: 100, failed: 100 };
  return map[status] ?? 0;
}

export function progressStage(
  status: ScanStatus,
  scanId: string,
  stageByScanId: Map<string, string>,
): string {
  if (status === "running" && scanId && stageByScanId.has(String(scanId))) {
    return stageByScanId.get(String(scanId))!;
  }
  const map: Record<string, string> = {
    queued: "等待启动",
    running: "扫描引擎启动中",
    succeeded: "扫描执行完成",
    failed: "扫描结束（异常）",
  };
  return map[status] || status;
}

export function progressFillClass(status: ScanStatus): string {
  if (status === "failed") return "progress-fill failed";
  if (status === "running") return "progress-fill running";
  return "progress-fill";
}

export function productLabel(scan: Scan, defaultProduct: string): string {
  return scan.product_name || defaultProduct || "AegisFlow-Default-Product";
}

export async function fetchRunningStages(
  scans: Scan[],
  stageByScanId: Map<string, string>,
  fetchLogs: (id: string) => Promise<{ logs: string }>,
): Promise<Map<string, string>> {
  const running = scans.filter((s) => s.status === "running").slice(0, 8);
  const next = new Map(
    [...stageByScanId.entries()].filter(([id]) => running.some((s) => String(s.id) === id)),
  );
  await Promise.all(
    running.map(async (scan) => {
      const id = String(scan.id);
      try {
        const { logs } = await fetchLogs(id);
        const matches = logs.match(/阶段\s*\d\/3[^\n=]+/g);
        if (matches?.length) next.set(id, matches[matches.length - 1].trim());
      } catch {
        /* ignore */
      }
    }),
  );
  return next;
}

export async function fetchReportSummaries(
  scans: Scan[],
  reportSummaryByScanId: Map<string, unknown>,
  runDirByScanId: Map<string, string>,
  fetchReport: (id: string) => Promise<{ summary?: unknown; meta?: { run_dir?: string } }>,
): Promise<void> {
  const pending = scans.filter((s) => canViewReport(s.status)).slice(0, 40);
  await Promise.all(
    pending.map(async (scan) => {
      const id = String(scan.id);
      if (reportSummaryByScanId.has(id)) return;
      try {
        const report = await fetchReport(id);
        reportSummaryByScanId.set(id, report.summary || null);
        if (report.meta?.run_dir) runDirByScanId.set(id, report.meta.run_dir);
      } catch {
        /* retry on next poll */
      }
    }),
  );
}

function canViewReport(status: string): boolean {
  return status === "succeeded" || status === "failed";
}

export function filterScans(scans: Scan[], query: string): Scan[] {
  const q = query.trim().toLowerCase();
  if (!q) return scans;
  return scans.filter((scan) => {
    const hay = [scan.id, ...(scan.targets || []), scan.product_name || "", taskName(scan)]
      .join(" ")
      .toLowerCase();
    return hay.includes(q);
  });
}

function taskName(scan: Scan): string {
  const targets = scan.targets || [];
  if (!targets.length) return "扫描任务";
  const first = targets[0];
  const suffix = targets.length > 1 ? ` 等${targets.length}个目标` : "";
  return `扫描 [${first}]${suffix}`;
}
