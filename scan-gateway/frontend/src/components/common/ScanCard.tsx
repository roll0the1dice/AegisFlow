import { InlineIcon, UI_ICONS } from "@/constants/icons";
import { canViewReport, formatDuration, formatTime, taskName, taskTypeLabel } from "@/lib/format";
import {
  productLabel,
  progressFillClass,
  progressPercent,
  progressStage,
} from "@/lib/scan";
import { StatusBadge } from "@/components/common/StatusBadge";
import type { ReportSummary, Scan } from "@/types";

function StatsGrid({ summary, status }: { summary?: ReportSummary | null; status: string }) {
  const pending = !summary && canViewReport(status);
  const hostsUp = summary?.hosts_up ?? 0;
  const hostsTotal = summary?.hosts_total ?? 0;
  const ports = summary?.ports_open ?? 0;
  const v = summary?.vulnerabilities || {};
  const total = v.total ?? 0;
  const critical = v.critical ?? 0;
  const vulnValue = pending ? "—" : critical > 0 ? `${total} (${critical} Critical)` : String(total);
  const vulnClass = pending ? "stat-box-value muted" : "stat-box-value";
  const hostValue = pending ? "—" : `${hostsUp} / ${hostsTotal}`;
  const portValue = pending ? "—" : String(ports);

  return (
    <div className="stats-grid">
      <div className="stat-box">
        <div className="stat-box-icon">
          <InlineIcon html={UI_ICONS.server} />
        </div>
        <div>
          <div className="stat-box-label">扫描目标主机</div>
          <div className={pending ? "stat-box-value muted" : "stat-box-value"}>{hostValue}</div>
        </div>
      </div>
      <div className="stat-box">
        <div className="stat-box-icon">
          <InlineIcon html={UI_ICONS.signal} />
        </div>
        <div>
          <div className="stat-box-label">发现开放端口</div>
          <div className={pending ? "stat-box-value muted" : "stat-box-value"}>{portValue}</div>
        </div>
      </div>
      <div className="stat-box stat-box-alert">
        <div className="stat-box-icon">
          <InlineIcon html={UI_ICONS.alert} />
        </div>
        <div>
          <div className="stat-box-label">检出安全漏洞</div>
          <div className={vulnClass}>{vulnValue}</div>
        </div>
      </div>
    </div>
  );
}

interface ScanCardProps {
  scan: Scan;
  defaultProduct: string;
  summary?: ReportSummary | null;
  runDir?: string;
  stageByScanId: Map<string, string>;
  onOpenLog: (scanId: string) => void;
  onOpenReport: (scanId: string) => void;
  onExport: (scanId: string) => void;
}

export function ScanCard({
  scan,
  defaultProduct,
  summary,
  runDir,
  stageByScanId,
  onOpenLog,
  onOpenReport,
  onExport,
}: ScanCardProps) {
  const id = String(scan.id);
  const pct = progressPercent(scan.status, id, stageByScanId);
  const duration = formatDuration(scan.created_at, scan.finished_at);
  const stageText = progressStage(scan.status, id, stageByScanId);
  const showArchive = runDir || canViewReport(scan.status);
  const showStats = summary || canViewReport(scan.status) || scan.status === "running";

  return (
    <article className="scan-card">
      <div className="scan-card-header">
        <div className="scan-card-title-row">
          <div className="scan-card-icon">
            <InlineIcon html={UI_ICONS.radar} />
          </div>
          <div className="scan-card-title-block">
            <div className="scan-card-title-line">
              <h3 className="scan-card-title">{taskName(scan)}</h3>
              <span className="scan-id-tag">#{scan.id}</span>
              <StatusBadge status={scan.status} />
            </div>
            <div className="scan-card-meta-tags">
              <span className="meta-tag">
                <InlineIcon html={UI_ICONS.layers} /> {taskTypeLabel()} (Assessment)
              </span>
              <span className="meta-tag">
                <InlineIcon html={UI_ICONS.shield} /> 引擎: Nmap + Nuclei (low~critical)
              </span>
            </div>
          </div>
        </div>
        <div className="scan-card-product">
          <span className="product-label">安全资产归属产品</span>
          <strong className="product-name">{productLabel(scan, defaultProduct)}</strong>
        </div>
      </div>
      <div className="scan-card-section scan-card-time-row">
        <InlineIcon html={UI_ICONS.clock} />
        <span>
          开始: {formatTime(scan.created_at)} → 结束: {formatTime(scan.finished_at)}
        </span>
        {duration ? <span className="duration-badge">{duration}</span> : null}
      </div>
      <div className="scan-card-progress">
        <div className="progress-header">
          <span className="progress-header-label">
            {pct}% · {stageText}
          </span>
        </div>
        <div className="progress-bar">
          <div className={progressFillClass(scan.status)} style={{ width: `${pct}%` }} />
        </div>
      </div>
      {showArchive ? (
        <div className="scan-card-archive">
          <span className="archive-path">
            <InlineIcon html={UI_ICONS.folder} /> 归档目录: {runDir || "生成中…"}
          </span>
          <div className="file-pills">
            <span className="file-pill">nmap_result.xml</span>
            <span className="file-pill">nuclei_result.jsonl</span>
          </div>
        </div>
      ) : null}
      {showStats ? <StatsGrid summary={summary} status={scan.status} /> : null}
      {scan.error ? <p className="scan-card-error">{scan.error}</p> : null}
      <div className="scan-card-footer">
        <p className="scan-card-hint">提示：可点击下方日志与报告按钮进行实时在线审查</p>
        <div className="scan-actions">
          <button className="btn btn-outline btn-sm" type="button" onClick={() => onOpenLog(id)}>
            <InlineIcon html={UI_ICONS.terminal} /> {scan.status === "running" ? "实时日志" : "查看日志"}
          </button>
          {canViewReport(scan.status) ? (
            <>
              <button className="btn btn-outline btn-sm" type="button" onClick={() => onOpenReport(id)}>
                <InlineIcon html={UI_ICONS.doc} /> 查看报告
              </button>
              <button className="btn btn-primary btn-sm" type="button" onClick={() => onExport(id)}>
                <InlineIcon html={UI_ICONS.download} /> 导出 HTML
              </button>
            </>
          ) : null}
        </div>
      </div>
    </article>
  );
}
