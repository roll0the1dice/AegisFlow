import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ApiError, fetchReports, fetchScanLogs, fetchScanReport, fetchScans } from "@/lib/api";
import { filterScans, fetchReportSummaries, fetchRunningStages } from "@/lib/scan";
import { ScanCard } from "@/components/common/ScanCard";
import { Pager } from "@/components/common/Pager";
import { downloadReportFile } from "@/components/dialogs/ReportDialog";
import type { ReportSummary, Scan } from "@/types";

interface TasksViewProps {
  active: boolean;
  defaultProduct: string;
  requiresAuth: boolean;
  onAuthRequired: () => void;
  onOpenLog: (scanId: string, isRunning: boolean) => void;
  onOpenReport: (scanId: string) => void;
}

export function TasksView({
  active,
  defaultProduct,
  requiresAuth,
  onAuthRequired,
  onOpenLog,
  onOpenReport,
}: TasksViewProps) {
  const [scans, setScans] = useState<Scan[]>([]);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [error, setError] = useState("");
  const [stageByScanId, setStageByScanId] = useState<Map<string, string>>(new Map());
  const stageRef = useRef(new Map<string, string>());
  const reportSummaryRef = useRef(new Map<string, ReportSummary | null>());
  const runDirRef = useRef(new Map<string, string>());
  const [, tick] = useState(0);

  const loadScans = useCallback(async () => {
    try {
      const [scanList, reports] = await Promise.all([fetchScans(), fetchReports().catch(() => [])]);
      for (const run of reports) {
        if (run.scan_id && run.run_dir) runDirRef.current.set(String(run.scan_id), run.run_dir);
      }
      const stages = await fetchRunningStages(scanList, stageRef.current, fetchScanLogs);
      stageRef.current = stages;
      setStageByScanId(new Map(stages));
      await fetchReportSummaries(scanList, reportSummaryRef.current, runDirRef.current, fetchScanReport);
      setScans(scanList);
      setError("");
      tick((n) => n + 1);
    } catch (err) {
      if (requiresAuth && err instanceof ApiError && err.status === 401) {
        onAuthRequired();
        return;
      }
      setError(err instanceof Error ? err.message : "加载失败");
    }
  }, [requiresAuth, onAuthRequired]);

  useEffect(() => {
    if (active) loadScans();
  }, [active, loadScans]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(loadScans, 4000);
    return () => clearInterval(timer);
  }, [active, loadScans]);

  useEffect(() => {
    setPage(1);
  }, [search, pageSize]);

  const filtered = useMemo(() => filterScans(scans, search), [scans, search]);
  const total = filtered.length;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(Math.max(page, 1), totalPages);
  const pageItems = useMemo(
    () => filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize),
    [filtered, currentPage, pageSize],
  );

  const handleExport = async (scanId: string) => {
    try {
      await downloadReportFile(scanId, "AegisFlow-安全评估报告", true);
    } catch (err) {
      alert(err instanceof Error ? err.message : "导出失败");
    }
  };

  return (
    <section id="view-tasks" className={`view${active ? " active" : ""}`}>
      <div className="panel panel-tasks">
        <div className="panel-head">
          <h2 className="panel-title">任务列表</h2>
          <button type="button" className="btn btn-outline btn-sm" onClick={loadScans}>
            刷新
          </button>
        </div>
        <div className="list-toolbar tasks-list-toolbar">
          <div className="tasks-list-pagination">
            <select
              className="tasks-list-select"
              value={pageSize}
              onChange={(e) => setPageSize(Number(e.target.value))}
            >
              <option value={10}>10 / 页</option>
              <option value={25}>25 / 页</option>
              <option value={50}>50 / 页</option>
            </select>
            <span className="tasks-list-total">共 {total} 条</span>
            <Pager
              total={total}
              pageSize={pageSize}
              page={currentPage}
              onPageChange={setPage}
              totalClassName="tasks-list-total"
            />
          </div>
          <input
            type="text"
            className="list-search"
            placeholder="按编号 / 目标筛选…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="scan-list scan-list-cards">
          {error ? (
            <p className="empty">{error}</p>
          ) : !filtered.length ? (
            <p className="empty">
              {scans.length ? "无匹配任务" : "暂无任务，请从「新建任务」发起扫描。"}
            </p>
          ) : (
            pageItems.map((scan) => (
              <ScanCard
                key={scan.id}
                scan={scan}
                defaultProduct={defaultProduct}
                summary={reportSummaryRef.current.get(String(scan.id))}
                runDir={runDirRef.current.get(String(scan.id))}
                stageByScanId={stageByScanId}
                onOpenLog={(id) => onOpenLog(id, scan.status === "running")}
                onOpenReport={onOpenReport}
                onExport={handleExport}
              />
            ))
          )}
        </div>
      </div>
    </section>
  );
}
