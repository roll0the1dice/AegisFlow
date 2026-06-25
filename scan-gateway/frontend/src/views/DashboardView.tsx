import { useCallback, useEffect, useRef, useState } from "react";
import * as echarts from "echarts";
import { ApiError, fetchScanReport, fetchScans } from "@/lib/api";
import { canViewReport, formatDateInput } from "@/lib/format";
import {
  aggregateDashboardReports,
  renderDashboardCharts,
  scanInDateRange,
  type DashboardChart,
} from "@/lib/dashboard";
import type { ScanReport } from "@/types";

interface DashboardViewProps {
  active: boolean;
  requiresAuth: boolean;
  onAuthRequired: () => void;
}

export function DashboardView({ active, requiresAuth, onAuthRequired }: DashboardViewProps) {
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [status, setStatus] = useState("加载中…");
  const [vulnTotal, setVulnTotal] = useState("—");
  const [ipTotal, setIpTotal] = useState("—");
  const chartsRef = useRef<Record<string, DashboardChart | undefined>>({});
  const loadingRef = useRef(false);

  useEffect(() => {
    if (!dateTo) {
      const end = new Date();
      const start = new Date();
      start.setDate(start.getDate() - 30);
      setDateFrom(formatDateInput(start));
      setDateTo(formatDateInput(end));
    }
  }, [dateTo]);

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

  const loadDashboard = useCallback(async () => {
    if (loadingRef.current) return;
    loadingRef.current = true;
    setStatus("正在加载扫描数据…");
    try {
      const start = dateFrom ? new Date(`${dateFrom}T00:00:00`) : null;
      const end = dateTo ? new Date(`${dateTo}T23:59:59.999`) : null;
      const scans = await fetchScans();
      const inRange = scans.filter((s) => canViewReport(s.status) && scanInDateRange(s, start, end));

      const reports: ScanReport[] = [];
      await Promise.all(
        inRange.slice(0, 60).map(async (scan) => {
          const id = String(scan.id);
          try {
            const report = await fetchScanReport(id);
            report.meta = {
              ...(report.meta || {}),
              finished_at: scan.finished_at || report.meta?.finished_at,
              started_at: scan.created_at || report.meta?.started_at,
            };
            reports.push(report);
          } catch {
            /* ignore */
          }
        }),
      );

      const data = aggregateDashboardReports(reports, dateTo);
      setVulnTotal(String(data.vulnTotal));
      setIpTotal(String(data.ipTotal));

      const rangeLabel = `${dateFrom || "—"} ~ ${dateTo || "—"}`;
      setStatus(
        reports.length
          ? `统计区间 ${rangeLabel}，共 ${reports.length} 个已完成扫描任务`
          : `统计区间 ${rangeLabel} 内暂无已完成扫描，请先执行任务列表中的评估扫描`,
      );

      ensureChart("chart-risk-gauge");
      ensureChart("chart-risk-trend");
      ensureChart("chart-host-pie");
      ensureChart("chart-risk-stack");
      renderDashboardCharts(chartsRef.current, data);
      requestAnimationFrame(resizeCharts);
    } catch (err) {
      if (requiresAuth && err instanceof ApiError && err.status === 401) {
        onAuthRequired();
        return;
      }
      setStatus(err instanceof Error ? err.message : "加载失败");
    } finally {
      loadingRef.current = false;
    }
  }, [dateFrom, dateTo, requiresAuth, onAuthRequired]);

  useEffect(() => {
    if (active && dateFrom && dateTo) loadDashboard();
  }, [active, dateFrom, dateTo, loadDashboard]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(loadDashboard, 4000);
    return () => clearInterval(timer);
  }, [active, loadDashboard]);

  useEffect(() => {
    window.addEventListener("resize", resizeCharts);
    return () => {
      window.removeEventListener("resize", resizeCharts);
      Object.values(chartsRef.current).forEach((chart) => chart?.dispose());
      chartsRef.current = {};
    };
  }, []);

  return (
    <section id="view-dashboard" className={`view${active ? " active" : ""}`}>
      <div className="panel panel-dashboard">
        <div className="panel-head dashboard-head">
          <h2 className="panel-title">仪表盘</h2>
          <div className="dashboard-toolbar">
            <input
              type="date"
              className="dashboard-date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
            />
            <span className="dashboard-date-sep">~</span>
            <input
              type="date"
              className="dashboard-date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
            />
            <button type="button" className="btn btn-outline btn-sm" onClick={loadDashboard}>
              刷新
            </button>
          </div>
        </div>
        <p className="hint dashboard-status">{status}</p>
        <div className="dashboard-grid">
          <div className="dashboard-card dashboard-card-stats">
            <h3 className="dashboard-card-title">资产统计</h3>
            <div className="dashboard-stat-panels">
              <div className="dashboard-stat-panel">
                <div className="dashboard-stat-label">检出漏洞总数</div>
                <div className="dashboard-stat-value">{vulnTotal}</div>
              </div>
              <div className="dashboard-stat-panel">
                <div className="dashboard-stat-label">资产 IP 总数</div>
                <div className="dashboard-stat-value">{ipTotal}</div>
              </div>
            </div>
          </div>
          <div className="dashboard-card dashboard-card-gauge">
            <h3 className="dashboard-card-title">资产风险值</h3>
            <div id="chart-risk-gauge" className="dashboard-chart" />
          </div>
          <div className="dashboard-card dashboard-card-wide">
            <h3 className="dashboard-card-title">资产风险趋势图</h3>
            <div id="chart-risk-trend" className="dashboard-chart" />
          </div>
          <div className="dashboard-card">
            <h3 className="dashboard-card-title">主机风险等级分布</h3>
            <div id="chart-host-pie" className="dashboard-chart" />
          </div>
          <div className="dashboard-card dashboard-card-wide-2">
            <h3 className="dashboard-card-title">资产风险分布趋势</h3>
            <div id="chart-risk-stack" className="dashboard-chart" />
          </div>
        </div>
      </div>
    </section>
  );
}
