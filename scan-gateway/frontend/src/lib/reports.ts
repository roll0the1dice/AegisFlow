import { REPORT_HIDDEN_KEY } from "@/constants/storage";
import { canViewReport, reportListName } from "@/lib/format";
import type { ReportListItem, ReportRun, Scan } from "@/types";

export function getHiddenReportIds(): Set<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(REPORT_HIDDEN_KEY) || "[]"));
  } catch {
    return new Set();
  }
}

export function hideReportIds(ids: string[]): void {
  const hidden = getHiddenReportIds();
  ids.forEach((id) => hidden.add(String(id)));
  localStorage.setItem(REPORT_HIDDEN_KEY, JSON.stringify([...hidden]));
}

export function buildReportListItems(runs: ReportRun[], scans: Scan[]): ReportListItem[] {
  const hidden = getHiddenReportIds();
  const runByScan = new Map(runs.filter((r) => r.scan_id).map((r) => [String(r.scan_id), r]));

  return scans
    .filter((s) => canViewReport(s.status) && !hidden.has(String(s.id)))
    .map((scan) => {
      const run = runByScan.get(String(scan.id));
      return {
        scanId: String(scan.id),
        name: reportListName(scan),
        type: "普通任务",
        content: "综述报表",
        subContent: "主机报表",
        format: "HTML",
        time: scan.finished_at || scan.created_at,
        progress: 100,
        status: scan.status,
        runDir: run?.run_dir || "",
      };
    })
    .sort((a, b) => new Date(b.time || 0).getTime() - new Date(a.time || 0).getTime());
}

export function filterReportList(items: ReportListItem[], query: string): ReportListItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) =>
    [item.name, item.scanId, item.type, item.content, item.runDir].join(" ").toLowerCase().includes(q),
  );
}

export function buildPagerPages(
  total: number,
  pageSize: number,
  page: number,
): { page: number; totalPages: number; pages: (number | "prev" | "next" | "ellipsis")[] } {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(page, 1), totalPages);
  const pages: (number | "prev" | "next" | "ellipsis")[] = ["prev"];
  const windowSize = 5;
  let start = Math.max(1, current - Math.floor(windowSize / 2));
  let end = Math.min(totalPages, start + windowSize - 1);
  start = Math.max(1, end - windowSize + 1);
  for (let p = start; p <= end; p += 1) pages.push(p);
  if (end < totalPages) {
    pages.push("ellipsis");
    pages.push(totalPages);
  }
  pages.push("next");
  return { page: current, totalPages, pages };
}
