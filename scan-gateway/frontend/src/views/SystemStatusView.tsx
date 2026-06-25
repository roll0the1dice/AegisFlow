import { useCallback, useEffect, useState } from "react";
import { fetchSystemMetrics, fetchSystemServices, metricLevel } from "@/lib/system-status";
import type { AppConfig, SystemServiceRow, SystemStatusMetrics } from "@/types";

interface SystemStatusViewProps {
  active: boolean;
  config: AppConfig | null;
}

const SERVICE_STATUS_LABEL: Record<SystemServiceRow["status"], string> = {
  running: "运行中",
  stopped: "已停止",
  warning: "异常",
};

export function SystemStatusView({ active, config }: SystemStatusViewProps) {
  const [metrics, setMetrics] = useState<SystemStatusMetrics | null>(null);
  const [services, setServices] = useState<SystemServiceRow[]>([]);

  const reload = useCallback(() => {
    setMetrics(fetchSystemMetrics(config));
    setServices(fetchSystemServices());
  }, [config]);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  useEffect(() => {
    if (!active) return;
    const timer = setInterval(reload, 15000);
    return () => clearInterval(timer);
  }, [active, reload]);

  const cards = metrics
    ? [
        { key: "cpu", label: "CPU", value: metrics.cpu },
        { key: "memory", label: "MEM", value: metrics.memory },
        { key: "disk", label: "DISK", value: metrics.disk },
      ]
    : [];

  return (
    <section id="view-system-status" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-page-head">
          <h2 className="sys-page-title">状态</h2>
          <button type="button" className="sys-tool-btn" onClick={reload}>
            刷新
          </button>
        </div>

        <div className="sys-metric-row">
          {cards.map((card) => (
            <div key={card.key} className={`sys-metric-card level-${metricLevel(card.value)}`}>
              <div className="sys-metric-label">{card.label}</div>
              <div className="sys-metric-value">{card.value.toFixed(2)}%</div>
              <div className="sys-metric-bar">
                <div className="sys-metric-fill" style={{ width: `${Math.min(100, card.value)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <div className="sys-status-grid">
          <div className="sys-panel">
            <h3 className="sys-panel-title">系统概况</h3>
            <dl className="sys-info-list">
              <div>
                <dt>主机名</dt>
                <dd>{metrics?.hostname || "—"}</dd>
              </div>
              <div>
                <dt>系统版本</dt>
                <dd>{metrics?.version || "—"}</dd>
              </div>
              <div>
                <dt>运行时间</dt>
                <dd>{metrics?.uptime || "—"}</dd>
              </div>
              <div>
                <dt>扫描引擎镜像</dt>
                <dd>
                  <code>{config?.image || "—"}</code>
                </dd>
              </div>
              <div>
                <dt>默认产品归类</dt>
                <dd>{config?.product_name || "—"}</dd>
              </div>
              <div>
                <dt>报告目录</dt>
                <dd>{config?.reports_dir || "—"}</dd>
              </div>
              <div>
                <dt>API 鉴权</dt>
                <dd>{config?.requires_auth ? "已启用" : "未启用"}</dd>
              </div>
              <div>
                <dt>更新时间</dt>
                <dd>{metrics?.updatedAt || "—"}</dd>
              </div>
            </dl>
          </div>

          <div className="sys-panel">
            <h3 className="sys-panel-title">服务状态</h3>
            <div className="sys-table-wrap">
              <table className="sys-table">
                <thead>
                  <tr>
                    <th>服务</th>
                    <th>状态</th>
                    <th>说明</th>
                  </tr>
                </thead>
                <tbody>
                  {services.map((item) => (
                    <tr key={item.id}>
                      <td>{item.name}</td>
                      <td>
                        <span className={`sys-svc-badge status-${item.status}`}>{SERVICE_STATUS_LABEL[item.status]}</span>
                      </td>
                      <td className="sys-muted">{item.description}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
