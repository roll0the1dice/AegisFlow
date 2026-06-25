import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import * as echarts from "echarts";
import { ApiError, fetchScanReport, fetchScans } from "@/lib/api";
import {
  aggregateAssetScope,
  buildAssetTree,
  filterAssetTree,
  flattenTreeNodes,
  hostRiskLabel,
  renderAssetCharts,
  riskScoreMeta,
} from "@/lib/assets";
import { normalizeAlertSeverity } from "@/lib/alerts";
import { canViewReport } from "@/lib/format";
import type { AssetTreeNode, Scan, ScanReport } from "@/types";
import type { DashboardChart } from "@/lib/dashboard";

type AssetTab = "overview" | "vulns" | "hosts";

interface AssetsViewProps {
  active: boolean;
  requiresAuth: boolean;
  onAuthRequired: () => void;
}

function defaultExpanded(node: AssetTreeNode): Set<string> {
  const ids = new Set<string>(["root"]);
  for (const product of node.children || []) {
    ids.add(product.id);
  }
  return ids;
}

function nodeDepth(type: AssetTreeNode["type"]): number {
  if (type === "root") return 0;
  if (type === "product") return 1;
  if (type === "scan") return 2;
  return 3;
}

export function AssetsView({ active, requiresAuth, onAuthRequired }: AssetsViewProps) {
  const [reports, setReports] = useState<ScanReport[]>([]);
  const [scans, setScans] = useState<Scan[]>([]);
  const [status, setStatus] = useState("加载中…");
  const [treeQuery, setTreeQuery] = useState("");
  const [selectedId, setSelectedId] = useState("root");
  const [expanded, setExpanded] = useState<Set<string>>(new Set(["root"]));
  const [tab, setTab] = useState<AssetTab>("overview");
  const [vulnQuery, setVulnQuery] = useState("");
  const chartsRef = useRef<Record<string, DashboardChart | undefined>>({});
  const loadingRef = useRef(false);

  const tree = useMemo(() => buildAssetTree(reports, scans), [reports, scans]);
  const filteredTree = useMemo(() => filterAssetTree(tree, treeQuery) || tree, [tree, treeQuery]);

  const selectedNode = useMemo(() => {
    const find = (node: AssetTreeNode): AssetTreeNode | null => {
      if (node.id === selectedId) return node;
      for (const child of node.children || []) {
        const hit = find(child);
        if (hit) return hit;
      }
      return null;
    };
    return find(filteredTree) || filteredTree;
  }, [filteredTree, selectedId]);

  const scope = useMemo(() => aggregateAssetScope(selectedNode, reports), [selectedNode, reports]);
  const riskMeta = riskScoreMeta(scope.riskScore);
  const visibleNodes = useMemo(() => flattenTreeNodes(filteredTree, expanded), [filteredTree, expanded]);

  const filteredFindings = useMemo(() => {
    const q = vulnQuery.trim().toLowerCase();
    if (!q) return scope.findings;
    return scope.findings.filter((item) =>
      [item.title, item.host, item.severity, item.source, ...(item.cve || [])].join(" ").toLowerCase().includes(q),
    );
  }, [scope.findings, vulnQuery]);

  const ensureChart = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return undefined;
    if (!chartsRef.current[id]) {
      chartsRef.current[id] = echarts.init(el) as DashboardChart;
    }
    return chartsRef.current[id];
  };

  const resizeCharts = () => {
    Object.values(chartsRef.current).forEach((chart) => chart?.resize());
  };

  const loadAssets = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setStatus("正在加载资产数据…");
    try {
      const scanList = await fetchScans();
      const completed = scanList.filter((scan) => canViewReport(scan.status));
      const nextReports: ScanReport[] = [];

      await Promise.all(
        completed.slice(0, 80).map(async (scan) => {
          const id = String(scan.id);
          try {
            const report = await fetchScanReport(id);
            report.meta = {
              ...(report.meta || {}),
              scan_id: id,
              product_name: scan.product_name || report.meta?.product_name,
              targets: scan.targets || report.meta?.targets,
              finished_at: scan.finished_at || report.meta?.finished_at,
              started_at: scan.created_at || report.meta?.started_at,
            };
            nextReports.push(report);
          } catch {
            /* ignore */
          }
        }),
      );

      setScans(scanList);
      setReports(nextReports);
      setExpanded(defaultExpanded(buildAssetTree(nextReports, scanList)));
      setStatus(
        nextReports.length
          ? `共 ${nextReports.length} 个已完成扫描，${nextReports.reduce((sum, r) => sum + (r.hosts?.length || 0), 0)} 台主机资产`
          : "暂无已完成扫描，请先在任务列表中执行评估扫描",
      );
    } catch (err) {
      if (requiresAuth && err instanceof ApiError && err.status === 401) {
        onAuthRequired();
        return;
      }
      setStatus(err instanceof Error ? err.message : "加载失败");
    } finally {
      loadingRef.current = false;
    }
  }, [requiresAuth, onAuthRequired]);

  useEffect(() => {
    if (active) loadAssets();
  }, [active, loadAssets]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(loadAssets, 8000);
    return () => clearInterval(timer);
  }, [active, loadAssets]);

  useEffect(() => {
    if (!active || tab !== "overview") return;
    ensureChart("asset-host-pie");
    ensureChart("asset-service-bar");
    renderAssetCharts(chartsRef.current, scope);
    requestAnimationFrame(resizeCharts);
  }, [active, tab, scope]);

  useEffect(() => {
    window.addEventListener("resize", resizeCharts);
    return () => {
      window.removeEventListener("resize", resizeCharts);
      Object.values(chartsRef.current).forEach((chart) => chart?.dispose());
      chartsRef.current = {};
    };
  }, []);

  const toggleExpand = (node: AssetTreeNode) => {
    if (!node.children?.length) return;
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(node.id)) next.delete(node.id);
      else next.add(node.id);
      return next;
    });
  };

  const selectNode = (node: AssetTreeNode) => {
    setSelectedId(node.id);
    if (node.type === "host") setTab("hosts");
  };

  return (
    <section id="view-assets" className={`view${active ? " active" : ""}`}>
      <div className="panel panel-assets">
        <div className="assets-head">
          <div>
            <h2 className="panel-title">资产管理</h2>
            <p className="hint assets-status">{status}</p>
          </div>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadAssets}>
            刷新
          </button>
        </div>

        <div className="assets-layout">
          <aside className="assets-tree-pane">
            <div className="assets-tree-search">
              <input
                type="search"
                placeholder="搜索资产 / 目标 / 产品"
                value={treeQuery}
                onChange={(e) => setTreeQuery(e.target.value)}
              />
            </div>
            <div className="assets-tree">
              {visibleNodes.map((node) => {
                const depth = nodeDepth(node.type);
                const hasChildren = !!node.children?.length;
                const isExpanded = expanded.has(node.id);
                return (
                  <button
                    key={node.id}
                    type="button"
                    className={`assets-tree-item${selectedId === node.id ? " active" : ""}`}
                    style={{ paddingLeft: `${14 + depth * 18}px` }}
                    onClick={() => selectNode(node)}
                  >
                    {hasChildren ? (
                      <span
                        className="assets-tree-toggle"
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExpand(node);
                        }}
                      >
                        {isExpanded ? "▾" : "▸"}
                      </span>
                    ) : (
                      <span className="assets-tree-toggle assets-tree-toggle-empty" />
                    )}
                    <span className="assets-tree-label">{node.label}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <div className="assets-main">
            <div className="assets-tabs">
              {(
                [
                  ["overview", "概览信息"],
                  ["vulns", "漏洞信息"],
                  ["hosts", "主机列表"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`assets-tab${tab === id ? " active" : ""}`}
                  onClick={() => setTab(id)}
                >
                  {label}
                </button>
              ))}
            </div>

            {tab === "overview" ? (
              <div className="assets-overview">
                <div className="assets-card assets-card-info">
                  <h3 className="assets-card-title">资产信息</h3>
                  <div className="assets-risk-banner">
                    <span className="assets-risk-icon" style={{ color: riskMeta.color }}>
                      !
                    </span>
                    <div>
                      <div className="assets-risk-label" style={{ color: riskMeta.color }}>
                        {scope.hostCount ? riskMeta.label : "暂无数据"}
                        {scope.hostCount ? ` (${scope.riskScore}分)` : ""}
                      </div>
                      <div className="assets-risk-sub">
                        {selectedNode.label} · 主机 {scope.hostCount} · 在线 {scope.hostsUp} · 漏洞 {scope.vulnTotal}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="assets-card">
                  <h3 className="assets-card-title">主机风险等级分布</h3>
                  <div className="assets-chart-row">
                    <div id="asset-host-pie" className="assets-chart assets-chart-pie" />
                    <div className="assets-legend-list">
                      {[
                        { label: "非常危险", key: "high", color: "#ff4d4f" },
                        { label: "比较危险", key: "medium", color: "#fa8c16" },
                        { label: "比较安全", key: "low", color: "#1677ff" },
                        { label: "非常安全", key: "safe", color: "#52c41a" },
                        { label: "未探测到", key: "undetected", color: "#bfbfbf" },
                      ].map((item) => (
                        <div key={item.key} className="assets-legend-item">
                          <span className="assets-legend-dot" style={{ background: item.color }} />
                          <span>{item.label}</span>
                          <strong>
                            {item.key === "undetected" ? scope.undetected : scope.hostBuckets[item.key] || 0}
                          </strong>
                        </div>
                      ))}
                      <div className="assets-legend-total">总计 {scope.hostCount} 台主机</div>
                    </div>
                  </div>
                </div>

                <div className="assets-card assets-card-wide">
                  <h3 className="assets-card-title">高中低风险分布（服务）</h3>
                  <div className="assets-service-grid">
                    <div id="asset-service-bar" className="assets-chart assets-chart-bar" />
                    <table className="assets-service-table">
                      <thead>
                        <tr>
                          <th>服务</th>
                          <th>高</th>
                          <th>中</th>
                          <th>低</th>
                          <th>总计</th>
                        </tr>
                      </thead>
                      <tbody>
                        {scope.serviceRows.length ? (
                          scope.serviceRows.map((row) => (
                            <tr key={row.service}>
                              <td>{row.service}</td>
                              <td className="sev-high">{row.high}</td>
                              <td className="sev-medium">{row.medium}</td>
                              <td className="sev-low">{row.low}</td>
                              <td>{row.total}</td>
                            </tr>
                          ))
                        ) : (
                          <tr>
                            <td colSpan={5} className="assets-empty-cell">
                              当前范围内暂无漏洞分布数据
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            ) : null}

            {tab === "vulns" ? (
              <div className="assets-table-pane">
                <div className="assets-table-toolbar">
                  <input
                    type="search"
                    placeholder="搜索漏洞标题 / 主机 / CVE"
                    value={vulnQuery}
                    onChange={(e) => setVulnQuery(e.target.value)}
                  />
                  <span className="assets-table-count">共 {filteredFindings.length} 条</span>
                </div>
                <div className="assets-table-wrap">
                  <table className="assets-table">
                    <thead>
                      <tr>
                        <th>风险等级</th>
                        <th>漏洞名称</th>
                        <th>主机</th>
                        <th>来源</th>
                        <th>CVE</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredFindings.length ? (
                        filteredFindings.map((finding, index) => {
                          const sev = normalizeAlertSeverity(finding.severity);
                          return (
                            <tr key={`${finding.host}-${finding.title}-${index}`}>
                              <td>
                                <span className={`severity-badge severity-${sev}`}>{sev}</span>
                              </td>
                              <td>{finding.title || "—"}</td>
                              <td>{finding.host || "—"}</td>
                              <td>{finding.source || "—"}</td>
                              <td>{finding.cve?.length ? finding.cve.join(", ") : "—"}</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="assets-empty-cell">
                            当前范围内暂无漏洞记录
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {tab === "hosts" ? (
              <div className="assets-table-pane">
                <div className="assets-table-toolbar">
                  <span className="assets-table-count">共 {scope.hosts.length} 台主机</span>
                </div>
                <div className="assets-table-wrap">
                  <table className="assets-table">
                    <thead>
                      <tr>
                        <th>IP 地址</th>
                        <th>主机名</th>
                        <th>状态</th>
                        <th>开放端口</th>
                        <th>漏洞数</th>
                        <th>风险等级</th>
                      </tr>
                    </thead>
                    <tbody>
                      {scope.hosts.length ? (
                        scope.hosts.map((host) => (
                          <tr key={host.address}>
                            <td>{host.address || "—"}</td>
                            <td>{host.hostname || "—"}</td>
                            <td>{host.state === "up" ? "在线" : host.state || "—"}</td>
                            <td>{host.ports_open ?? "—"}</td>
                            <td>{host.vuln_count ?? 0}</td>
                            <td>{hostRiskLabel(host.max_severity)}</td>
                          </tr>
                        ))
                      ) : (
                        <tr>
                          <td colSpan={6} className="assets-empty-cell">
                            当前范围内暂无主机资产
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </section>
  );
}
