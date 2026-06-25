import { useCallback, useEffect, useState } from "react";
import { InlineIcon, UI_ICONS } from "@/constants/icons";
import { ApiError, fetchScanReport, fetchScans } from "@/lib/api";
import {
  alertStatusLabel,
  buildAlertItemsFromReports,
  filterAlerts,
  setAlertStatus,
  shouldIncludeFinding,
} from "@/lib/alerts";
import { canViewReport, formatTime } from "@/lib/format";
import { Pager } from "@/components/common/Pager";
import type { AlertItem, ScanReport } from "@/types";

interface AlertsViewProps {
  active: boolean;
  requiresAuth: boolean;
  onAuthRequired: () => void;
  onOpenReport: (scanId: string) => void;
}

export function AlertsView({ active, requiresAuth, onAuthRequired, onOpenReport }: AlertsViewProps) {
  const [items, setItems] = useState<AlertItem[]>([]);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [configOpen, setConfigOpen] = useState(false);
  const [showInfo, setShowInfo] = useState(false);
  const [minSeverity, setMinSeverity] = useState("medium");
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [checkAll, setCheckAll] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [reportsCache, setReportsCache] = useState<ScanReport[]>([]);

  const rebuildFromCache = useCallback(
    (reports: ScanReport[]) => {
      const filteredReports = reports.map((report) => ({
        ...report,
        findings: (report.findings || []).filter((f) => shouldIncludeFinding(f, minSeverity, showInfo)),
      }));
      setItems(buildAlertItemsFromReports(filteredReports));
    },
    [minSeverity, showInfo],
  );

  const loadAlerts = useCallback(
    async (forceFetch = true) => {
      if (loading) return;
      setLoading(true);
      setError("");
      try {
        let reports = reportsCache;
        if (forceFetch || !reports.length) {
          const scans = await fetchScans();
          const completed = scans.filter((s) => canViewReport(s.status));
          const nextReports: ScanReport[] = [];
          await Promise.all(
            completed.slice(0, 80).map(async (scan) => {
              const id = String(scan.id);
              try {
                const report = await fetchScanReport(id);
                report.meta = {
                  ...(report.meta || {}),
                  scan_id: id,
                  finished_at: scan.finished_at || report.meta?.finished_at,
                  started_at: scan.created_at || report.meta?.started_at,
                };
                nextReports.push(report);
              } catch {
                /* ignore */
              }
            }),
          );
          reports = nextReports;
          setReportsCache(nextReports);
        }
        rebuildFromCache(reports);
      } catch (err) {
        if (requiresAuth && err instanceof ApiError && err.status === 401) {
          onAuthRequired();
          return;
        }
        setError(err instanceof Error ? err.message : "加载失败");
      } finally {
        setLoading(false);
      }
    },
    [loading, reportsCache, rebuildFromCache, requiresAuth, onAuthRequired],
  );

  useEffect(() => {
    if (active) loadAlerts(true);
  }, [active]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (active) {
      const timer = setInterval(() => loadAlerts(true), 4000);
      return () => clearInterval(timer);
    }
  }, [active, loadAlerts]);

  useEffect(() => {
    if (reportsCache.length) rebuildFromCache(reportsCache);
  }, [minSeverity, showInfo, reportsCache, rebuildFromCache]);

  const filtered = filterAlerts(items, query);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const startIdx = (currentPage - 1) * pageSize;
  const pageItems = filtered.slice(startIdx, startIdx + pageSize);

  const toggleRow = (id: string, checked: boolean) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const markConfirmed = () => {
    if (!selected.size) {
      alert("请先选择要标记的告警。");
      return;
    }
    selected.forEach((id) => setAlertStatus(id, "confirmed"));
    setItems((prev) =>
      prev.map((item) => (selected.has(item.id) ? { ...item, status: "confirmed" } : item)),
    );
    setSelected(new Set());
    setCheckAll(false);
  };

  return (
    <section id="view-alerts" className={`view${active ? " active" : ""}`}>
      <div className="panel panel-alerts">
        <div className="panel-head alerts-head">
          <h2 className="panel-title">告警管理</h2>
          <button type="button" className="btn btn-outline btn-sm" title="筛选与显示设置" onClick={() => setConfigOpen((v) => !v)}>
            配置
          </button>
        </div>
        <div className="alerts-toolbar">
          <button type="button" className="alerts-tool-btn" onClick={() => setSearchOpen((v) => !v)}>
            🔍 查询
          </button>
          <div className="alerts-pagination">
            <select
              className="alerts-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setPage(1);
              }}
            >
              <option value={25}>25 / 页</option>
              <option value={50}>50 / 页</option>
              <option value={100}>100 / 页</option>
            </select>
            <span className="alerts-total">共 {total} 条</span>
            <Pager total={total} pageSize={pageSize} page={currentPage} onPageChange={setPage} />
          </div>
          <div className="alerts-tool-actions">
            <button type="button" className="alerts-tool-btn" onClick={() => loadAlerts(true)}>
              刷新
            </button>
            <button type="button" className="alerts-tool-btn alerts-tool-danger" onClick={markConfirmed}>
              标记已确认
            </button>
          </div>
        </div>
        <div className={`alerts-search-bar${searchOpen ? "" : " hidden"}`}>
          <input
            type="text"
            placeholder="按风险名称 / IP / CVE / 任务编号筛选…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
          />
        </div>
        <div className={`alerts-config-bar${configOpen ? "" : " hidden"}`}>
          <label className="alerts-filter-label">
            <input type="checkbox" checked={showInfo} onChange={(e) => setShowInfo(e.target.checked)} />
            显示端口暴露类低风险告警
          </label>
          <label className="alerts-filter-label">
            最低严重级别
            <select
              className="alerts-select"
              value={minSeverity}
              onChange={(e) => setMinSeverity(e.target.value)}
            >
              <option value="info">全部</option>
              <option value="low">低危及以上</option>
              <option value="medium">中危及以上</option>
              <option value="high">高危及以上</option>
              <option value="critical">仅严重</option>
            </select>
          </label>
        </div>
        <div className="alerts-table-wrap">
          <table className="alerts-table">
            <thead>
              <tr>
                <th className="col-check">
                  <input
                    type="checkbox"
                    checked={checkAll}
                    onChange={(e) => {
                      setCheckAll(e.target.checked);
                      setSelected(e.target.checked ? new Set(pageItems.map((i) => i.id)) : new Set());
                    }}
                  />
                </th>
                <th className="col-seq">序号</th>
                <th className="col-name">风险名称</th>
                <th className="col-type">风险类型</th>
                <th className="col-ip">IP 地址</th>
                <th className="col-time">发现时间</th>
                <th className="col-owner">责任人</th>
                <th className="col-status">风险状态</th>
                <th className="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              {loading && !items.length ? (
                <tr>
                  <td colSpan={9} className="alerts-empty">
                    正在加载告警数据…
                  </td>
                </tr>
              ) : error ? (
                <tr>
                  <td colSpan={9} className="alerts-empty">
                    {error}
                  </td>
                </tr>
              ) : !total ? (
                <tr>
                  <td colSpan={9} className="alerts-empty">
                    暂无告警记录，请先完成评估扫描任务
                  </td>
                </tr>
              ) : (
                pageItems.map((item, idx) => (
                  <tr key={item.id} className={selected.has(item.id) ? "row-selected" : undefined}>
                    <td className="col-check">
                      <input
                        type="checkbox"
                        checked={selected.has(item.id)}
                        onChange={(e) => toggleRow(item.id, e.target.checked)}
                      />
                    </td>
                    <td className="col-seq">{startIdx + idx + 1}</td>
                    <td className="col-name">
                      <span className={`alert-risk-name sev-${item.severity}`}>{item.title}</span>
                    </td>
                    <td className="col-type">
                      <span className="alert-type-cell">
                        <span className="alert-type-icon">
                          <InlineIcon html={UI_ICONS.shield} />
                        </span>
                        {item.riskType}
                      </span>
                    </td>
                    <td className="col-ip">{item.host}</td>
                    <td className="col-time">{formatTime(item.discoveredAt)}</td>
                    <td className="col-owner">{item.owner}</td>
                    <td className="col-status">
                      <span className={`alert-status${item.status === "new" ? "" : ` ${item.status}`}`}>
                        {alertStatusLabel(item.status)}
                      </span>
                    </td>
                    <td className="col-actions">
                      <button
                        type="button"
                        className="alert-action-btn"
                        title="查看报告"
                        onClick={() => onOpenReport(item.scanId)}
                      >
                        📄
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
