import { HOST_RISK_BUCKETS, RISK_COLORS } from "@/constants/dashboard";
import { normalizeAlertSeverity, severityRank } from "@/lib/alerts";
import { riskLevelFromScore, vulnRiskScore, type DashboardChart } from "@/lib/dashboard";
import { taskName } from "@/lib/format";
import type {
  AssetScopeData,
  AssetTreeNode,
  ReportFinding,
  Scan,
  ScanReport,
  ServiceVulnRow,
} from "@/types";

const SERVICE_CATEGORIES = ["WWW", "SSL/TLS", "数据库", "SMB", "SSH", "应用漏洞", "其他服务"] as const;

function hostRiskBucket(maxSeverity?: string): string {
  const sev = String(maxSeverity || "info").toLowerCase();
  if (sev === "critical" || sev === "high") return "high";
  if (sev === "medium") return "medium";
  if (sev === "low") return "low";
  return "safe";
}

export function hostRiskLabel(maxSeverity?: string): string {
  const bucket = hostRiskBucket(maxSeverity);
  return HOST_RISK_BUCKETS.find((item) => item.key === bucket)?.label || "未探测到";
}

function severityBand(severity?: string): "high" | "medium" | "low" {
  const sev = normalizeAlertSeverity(severity);
  if (sev === "critical" || sev === "high") return "high";
  if (sev === "medium") return "medium";
  return "low";
}

export function categorizeFindingService(finding: ReportFinding): string {
  const title = String(finding.title || "").toLowerCase();
  const port = finding.port;
  const source = finding.source;

  if (source === "nuclei") {
    if (title.includes("ssl") || title.includes("tls")) return "SSL/TLS";
    if (title.includes("web") || finding.url) return "WWW";
    return "应用漏洞";
  }

  if (title.includes("http") || title.includes("www") || port === 80 || port === 8080 || port === 8443) {
    return "WWW";
  }
  if (title.includes("ssl") || title.includes("tls") || port === 443) return "SSL/TLS";
  if (
    title.includes("mysql") ||
    title.includes("postgres") ||
    title.includes("redis") ||
    title.includes("mongo") ||
    port === 3306 ||
    port === 5432 ||
    port === 6379 ||
    port === 27017
  ) {
    return "数据库";
  }
  if (title.includes("smb") || port === 445 || port === 139) return "SMB";
  if (title.includes("ssh") || port === 22) return "SSH";
  return "其他服务";
}

export function buildAssetTree(reports: ScanReport[], scans: Scan[]): AssetTreeNode {
  const scanMap = new Map(scans.map((scan) => [String(scan.id), scan]));
  const productGroups = new Map<string, AssetTreeNode>();

  for (const report of reports) {
    const scanId = String(report.meta?.scan_id || "");
    const scan = scanMap.get(scanId);
    const productName = report.meta?.product_name || scan?.product_name || "未分类资产";
    const targets = report.meta?.targets || scan?.targets || [];
    const targetLabel = targets.length
      ? targets.join(", ")
      : taskName(scan || { id: scanId, targets: [], status: "succeeded" });

    if (!productGroups.has(productName)) {
      productGroups.set(productName, {
        id: `product:${productName}`,
        label: productName,
        type: "product",
        productName,
        children: [],
      });
    }

    productGroups.get(productName)!.children!.push({
      id: `scan:${scanId}`,
      label: targetLabel,
      type: "scan",
      productName,
      scanId,
      children: (report.hosts || []).map((host) => ({
        id: `host:${scanId}:${host.address || ""}`,
        label: host.hostname ? `${host.address} (${host.hostname})` : String(host.address || "未知主机"),
        type: "host",
        productName,
        scanId,
        hostAddress: host.address,
      })),
    });
  }

  return {
    id: "root",
    label: "全部项目",
    type: "root",
    children: [...productGroups.values()].sort((a, b) => a.label.localeCompare(b.label, "zh-CN")),
  };
}

function filterReportsForNode(node: AssetTreeNode, reports: ScanReport[]): ScanReport[] {
  if (node.type === "root") return reports;

  return reports
    .filter((report) => {
      const scanId = String(report.meta?.scan_id || "");
      const productName = report.meta?.product_name || "未分类资产";
      if (node.type === "product") return productName === node.productName;
      if (node.type === "scan") return scanId === node.scanId;
      if (node.type === "host") return scanId === node.scanId;
      return false;
    })
    .map((report) => {
      if (node.type !== "host") return report;
      const hosts = (report.hosts || []).filter((host) => host.address === node.hostAddress);
      const findings = (report.findings || []).filter((finding) => finding.host === node.hostAddress);
      return { ...report, hosts, findings };
    });
}

function aggregateServiceRows(findings: ReportFinding[]): ServiceVulnRow[] {
  const rows = new Map<string, ServiceVulnRow>();
  for (const category of SERVICE_CATEGORIES) {
    rows.set(category, { service: category, high: 0, medium: 0, low: 0, total: 0 });
  }

  for (const finding of findings) {
    const service = categorizeFindingService(finding);
    const row = rows.get(service) || { service, high: 0, medium: 0, low: 0, total: 0 };
    const band = severityBand(finding.severity);
    row[band] += 1;
    row.total += 1;
    rows.set(service, row);
  }

  return [...rows.values()].filter((row) => row.total > 0);
}

export function aggregateAssetScope(node: AssetTreeNode, reports: ScanReport[]): AssetScopeData {
  const scopedReports = filterReportsForNode(node, reports);
  const hosts = scopedReports.flatMap((report) => report.hosts || []);
  const findings = scopedReports.flatMap((report) => report.findings || []);
  const hostBuckets: Record<string, number> = { safe: 0, low: 0, medium: 0, high: 0 };
  let hostsUp = 0;
  let undetected = 0;

  for (const host of hosts) {
    if (host.state === "up") hostsUp += 1;
    if (!host.vuln_count && host.state !== "up") {
      undetected += 1;
      continue;
    }
    const bucket = hostRiskBucket(host.max_severity);
    hostBuckets[bucket] = (hostBuckets[bucket] || 0) + 1;
  }

  const vulnCounts = { critical: 0, high: 0, medium: 0, low: 0, info: 0, total: 0 };
  for (const finding of findings) {
    const sev = normalizeAlertSeverity(finding.severity);
    vulnCounts[sev] = (vulnCounts[sev] || 0) + 1;
    vulnCounts.total += 1;
  }

  const nucleiFindings = findings.filter((f) => f.source === "nuclei");
  const riskScore = nucleiFindings.length
    ? vulnRiskScore({
        critical: vulnCounts.critical,
        high: vulnCounts.high,
        medium: vulnCounts.medium,
        low: vulnCounts.low,
        info: 0,
        total: nucleiFindings.length,
      })
    : vulnRiskScore(vulnCounts);

  return {
    label: node.label,
    hostCount: hosts.length,
    hostsUp,
    vulnTotal: vulnCounts.total,
    riskScore,
    hostBuckets,
    serviceRows: aggregateServiceRows(findings),
    hosts,
    findings: [...findings].sort(
      (a, b) => severityRank(b.severity || "info") - severityRank(a.severity || "info"),
    ),
    undetected,
  };
}

export function filterAssetTree(node: AssetTreeNode, query: string): AssetTreeNode | null {
  const q = query.trim().toLowerCase();
  if (!q) return node;

  const matchSelf = node.label.toLowerCase().includes(q);
  const children = (node.children || [])
    .map((child) => filterAssetTree(child, query))
    .filter((child): child is AssetTreeNode => !!child);

  if (matchSelf || children.length) {
    return { ...node, children };
  }
  return null;
}

export function flattenTreeNodes(node: AssetTreeNode, expanded: Set<string>): AssetTreeNode[] {
  const rows: AssetTreeNode[] = [node];
  if (!expanded.has(node.id) || !node.children?.length) return rows;
  for (const child of node.children) {
    rows.push(...flattenTreeNodes(child, expanded));
  }
  return rows;
}

export function renderAssetCharts(
  charts: Record<string, DashboardChart | undefined>,
  data: AssetScopeData,
): void {
  const pie = charts["asset-host-pie"];
  const bar = charts["asset-service-bar"];
  if (!pie || !bar) return;

  const pieData: { name: string; value: number }[] = HOST_RISK_BUCKETS.map((bucket) => ({
    name: bucket.label,
    value: data.hostBuckets[bucket.key] || 0,
  }));
  if (data.undetected) {
    pieData.push({ name: "未探测到", value: data.undetected });
  }

  pie.setOption(
    {
      tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
      legend: {
        orient: "vertical",
        right: 0,
        top: "middle",
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: "#666" },
      },
      color: [RISK_COLORS.high, RISK_COLORS.medium, RISK_COLORS.low, RISK_COLORS.safe, "#bfbfbf"],
      series: [
        {
          type: "pie",
          radius: ["38%", "62%"],
          center: ["36%", "50%"],
          label: { show: false },
          data: pieData,
        },
      ],
    },
    true,
  );

  const services = data.serviceRows.map((row) => row.service);
  bar.setOption(
    {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: {
        top: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: "#666" },
      },
      grid: { left: 44, right: 16, top: 36, bottom: 28 },
      xAxis: {
        type: "category",
        data: services,
        axisLabel: { fontSize: 11, color: "#666", interval: 0, rotate: services.length > 5 ? 24 : 0 },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        axisLabel: { fontSize: 11, color: "#666" },
      },
      color: [RISK_COLORS.high, RISK_COLORS.medium, RISK_COLORS.low],
      series: [
        { name: "高风险", type: "bar", stack: "risk", barMaxWidth: 28, data: data.serviceRows.map((row) => row.high) },
        { name: "中风险", type: "bar", stack: "risk", barMaxWidth: 28, data: data.serviceRows.map((row) => row.medium) },
        { name: "低风险", type: "bar", stack: "risk", barMaxWidth: 28, data: data.serviceRows.map((row) => row.low) },
      ],
    },
    true,
  );
}

export function riskScoreMeta(score: number): { label: string; color: string } {
  return riskLevelFromScore(score);
}
