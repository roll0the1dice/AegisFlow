import { ALERT_SEVERITY_ORDER } from "@/constants/dashboard";
import { ALERT_STATUS_KEY } from "@/constants/storage";
import type { AlertItem, AlertSeverity, ScanReport } from "@/types";

export function normalizeAlertSeverity(value?: string): AlertSeverity {
  const sev = String(value || "info").toLowerCase();
  return (ALERT_SEVERITY_ORDER as readonly string[]).includes(sev)
    ? (sev as AlertSeverity)
    : "info";
}

export function severityRank(severity: AlertSeverity | string): number {
  return ALERT_SEVERITY_ORDER.indexOf(normalizeAlertSeverity(severity));
}

export function getAlertStatuses(): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(ALERT_STATUS_KEY) || "{}");
  } catch {
    return {};
  }
}

export function setAlertStatus(id: string, status: string): void {
  const map = getAlertStatuses();
  map[id] = status;
  localStorage.setItem(ALERT_STATUS_KEY, JSON.stringify(map));
}

export function alertStatusLabel(status: string): string {
  const map: Record<string, string> = { new: "新建", confirmed: "已确认", ignored: "已忽略" };
  return map[status] || "新建";
}

function formatAlertTitle(finding: { title?: string; cve?: string[] }): string {
  const title = finding.title || "未知风险";
  const cves = finding.cve || [];
  if (!cves.length) return title;
  return `${title}(${cves.join(", ")})`;
}

function alertRiskType(finding: { source?: string }): string {
  if (finding.source === "nmap") return "端口暴露风险";
  return "系统漏洞风险";
}

export function shouldIncludeFinding(
  finding: { severity?: string; source?: string },
  minSeverity: string,
  showInfo: boolean,
): boolean {
  const severity = normalizeAlertSeverity(finding.severity);
  if (severityRank(severity) < severityRank(minSeverity)) return false;
  if (finding.source === "nmap" && severity === "info" && !showInfo) return false;
  return true;
}

export function buildAlertItemsFromReports(reports: ScanReport[]): AlertItem[] {
  const statusMap = getAlertStatuses();
  const items: AlertItem[] = [];

  for (const report of reports) {
    const scanId = String(report.meta?.scan_id || "");
    const discoveredAt = report.meta?.finished_at || report.meta?.started_at || "";
    (report.findings || []).forEach((finding, index) => {
      const severity = normalizeAlertSeverity(finding.severity);
      const id = `${scanId}-${index}`;
      items.push({
        id,
        scanId,
        title: formatAlertTitle(finding),
        riskType: alertRiskType(finding),
        host: finding.host || "—",
        discoveredAt,
        owner: "—",
        status: (statusMap[id] as AlertItem["status"]) || "new",
        severity,
      });
    });
  }

  return items.sort((a, b) => new Date(b.discoveredAt || 0).getTime() - new Date(a.discoveredAt || 0).getTime());
}

export function filterAlerts(items: AlertItem[], query: string): AlertItem[] {
  const q = query.trim().toLowerCase();
  if (!q) return items;
  return items.filter((item) =>
    [item.title, item.host, item.scanId, item.riskType, item.severity].join(" ").toLowerCase().includes(q),
  );
}
