import { useCallback, useEffect, useRef, useState } from "react";
import { PACKAGE_TYPE_LABELS, UPGRADE_CYCLE_OPTIONS } from "@/constants/system-service";
import {
  checkForUpdates,
  loadSystemService,
  runDiagnosis,
  runImmediateUpgrade,
  runMaintenanceAction,
  saveImmediateOptions,
  saveScheduledUpgrade,
} from "@/lib/system-service";
import type { DiagnosisResult, ImmediateUpgradeOptions, ScheduledUpgradeSettings, SystemServiceData, UpgradeHistoryItem } from "@/types";

interface SystemServiceViewProps {
  active: boolean;
}

type ServiceTab = "upgrade" | "diagnosis" | "maintenance";

const SERVICE_TABS: { id: ServiceTab; label: string }[] = [
  { id: "upgrade", label: "系统升级" },
  { id: "diagnosis", label: "系统诊断" },
  { id: "maintenance", label: "系统维护" },
];

const INSTALL_MODE_OPTIONS: { value: ScheduledUpgradeSettings["installMode"]; label: string }[] = [
  { value: "auto", label: "自动安装" },
  { value: "review", label: "复核" },
  { value: "off", label: "关闭自动安装" },
];

function HistoryDialog({
  open,
  items,
  onClose,
}: {
  open: boolean;
  items: UpgradeHistoryItem[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={ref} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>历史更新</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body">
        <table className="sys-table">
          <thead>
            <tr>
              <th>升级包</th>
              <th>版本</th>
              <th>时间</th>
              <th>状态</th>
            </tr>
          </thead>
          <tbody>
            {items.length ? (
              items.map((item) => (
                <tr key={item.id}>
                  <td>{item.title}</td>
                  <td>{item.version}</td>
                  <td>{item.time}</td>
                  <td>{item.status === "success" ? "成功" : item.status === "failed" ? "失败" : "进行中"}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={4} className="sys-muted">
                  暂无历史记录
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </dialog>
  );
}

export function SystemServiceView({ active }: SystemServiceViewProps) {
  const [tab, setTab] = useState<ServiceTab>("upgrade");
  const [data, setData] = useState<SystemServiceData | null>(null);
  const [scheduledDraft, setScheduledDraft] = useState<ScheduledUpgradeSettings | null>(null);
  const [immediateDraft, setImmediateDraft] = useState<ImmediateUpgradeOptions | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [manualFile, setManualFile] = useState<File | null>(null);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(() => {
    const loaded = loadSystemService();
    setData(loaded);
    setScheduledDraft({ ...loaded.scheduled });
    setImmediateDraft({ ...loaded.immediate });
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const handleSaveScheduled = () => {
    if (!scheduledDraft) return;
    saveScheduledUpgrade(scheduledDraft);
    reload();
    alert("定时升级配置已保存。");
  };

  const handleManualUpgrade = () => {
    if (!manualFile) {
      alert("请先选择升级包文件。");
      return;
    }
    alert(`已开始上传并安装「${manualFile.name}」（模拟）。`);
    setManualFile(null);
    if (fileRef.current) fileRef.current.value = "";
  };

  const handleCheckUpdates = () => {
    if (!immediateDraft) return;
    const result = checkForUpdates(immediateDraft);
    setData(result);
    setImmediateDraft({ ...result.immediate });
  };

  const handleImmediateUpgrade = () => {
    if (!immediateDraft) return;
    if (!data?.availableUpdates) {
      alert("请先检查更新。");
      return;
    }
    if (!confirm("确定立即安装可用更新？")) return;
    const { data: next, applied } = runImmediateUpgrade(immediateDraft);
    setData(next);
    setImmediateDraft({ ...next.immediate });
    alert(`已安装 ${applied} 个升级包（模拟）。`);
  };

  const handleRunDiagnosis = () => {
    setDiagnosis(runDiagnosis());
  };

  const handleMaintenance = (action: string) => {
    alert(runMaintenanceAction(action));
  };

  const renderUpgrade = () =>
    scheduledDraft && immediateDraft ? (
      <div className="sys-upgrade-layout">
        <div className="sys-service-card">
          <h3 className="sys-service-card-title">定时升级</h3>
          <div className="sys-form-grid sys-form-grid-single">
            <label>
              <span>升级地址</span>
              <input
                type="url"
                value={scheduledDraft.upgradeUrl}
                onChange={(e) => setScheduledDraft({ ...scheduledDraft, upgradeUrl: e.target.value })}
              />
            </label>
            <label>
              <span>升级周期</span>
              <select
                value={scheduledDraft.cycle}
                onChange={(e) =>
                  setScheduledDraft({ ...scheduledDraft, cycle: e.target.value as ScheduledUpgradeSettings["cycle"] })
                }
              >
                {UPGRADE_CYCLE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <span>更新时间</span>
              <input
                type="time"
                value={scheduledDraft.updateTime}
                onChange={(e) => setScheduledDraft({ ...scheduledDraft, updateTime: e.target.value })}
              />
              <span className="field-hint">格式：HH:mm</span>
            </label>
            <fieldset className="sys-fieldset">
              <legend>安装方式</legend>
              <div className="sys-radio-group">
                {INSTALL_MODE_OPTIONS.map((opt) => (
                  <label key={opt.value} className="radio-label">
                    <input
                      type="radio"
                      name="install-mode"
                      checked={scheduledDraft.installMode === opt.value}
                      onChange={() => setScheduledDraft({ ...scheduledDraft, installMode: opt.value })}
                    />
                    {opt.label}
                  </label>
                ))}
              </div>
            </fieldset>
            <label className="checkbox-label">
              <input
                type="checkbox"
                checked={scheduledDraft.useHttpProxy}
                onChange={(e) => setScheduledDraft({ ...scheduledDraft, useHttpProxy: e.target.checked })}
              />
              使用 HTTP 代理
            </label>
          </div>
          <div className="sys-form-actions">
            <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveScheduled}>
              确定
            </button>
          </div>
        </div>

        <div className="sys-service-card">
          <h3 className="sys-service-card-title">手动升级</h3>
          <div className="sys-manual-upgrade">
            <span className="sys-manual-label">选择升级包</span>
            <button type="button" className="sys-tool-btn" onClick={() => fileRef.current?.click()}>
              选择文件
            </button>
            <span className="sys-manual-file">{manualFile?.name || "未选择文件"}</span>
            <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleManualUpgrade}>
              升级
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".bin,.pkg,.zip,.tar.gz"
              className="auth-import-file"
              onChange={(e) => setManualFile(e.target.files?.[0] || null)}
            />
          </div>
        </div>

        <div className="sys-service-card sys-service-card-wide">
          <h3 className="sys-service-card-title">立即升级</h3>
          <div className="sys-immediate-types">
            {PACKAGE_TYPE_LABELS.map((item) => (
              <label key={item.key} className="checkbox-label">
                <input
                  type="checkbox"
                  checked={immediateDraft[item.key]}
                  onChange={(e) => {
                    const next = { ...immediateDraft, [item.key]: e.target.checked };
                    setImmediateDraft(next);
                    saveImmediateOptions(next);
                  }}
                />
                {item.label}
              </label>
            ))}
          </div>
          <div className="sys-immediate-actions">
            <button type="button" className="sys-tool-btn" onClick={handleCheckUpdates}>
              检查更新
            </button>
            <span className="sys-update-status">
              {data?.availableUpdates ? `${data.availableUpdates} 个可用更新` : "暂无可用更新"}
            </span>
            <button type="button" className="link-text" onClick={() => setHistoryOpen(true)}>
              历史更新
            </button>
          </div>
          <p className="sys-muted sys-last-check">上次检查：{data?.lastCheckAt || "—"}</p>
          <div className="sys-form-actions">
            <button
              type="button"
              className="sys-tool-btn sys-tool-primary"
              disabled={!data?.availableUpdates}
              onClick={handleImmediateUpgrade}
            >
              立即更新
            </button>
          </div>
        </div>
      </div>
    ) : null;

  const renderDiagnosis = () => (
    <div className="sys-config-section">
      <h3 className="sys-config-section-title">系统诊断</h3>
      <p className="sys-muted">检测升级服务器、DNS、磁盘与核心服务状态。</p>
      <div className="sys-form-actions">
        <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleRunDiagnosis}>
          开始诊断
        </button>
      </div>
      {diagnosis.length ? (
        <div className="sys-table-wrap" style={{ marginTop: 16 }}>
          <table className="sys-table">
            <thead>
              <tr>
                <th>检查项</th>
                <th>状态</th>
                <th>说明</th>
                <th>时间</th>
              </tr>
            </thead>
            <tbody>
              {diagnosis.map((item) => (
                <tr key={item.id}>
                  <td>{item.name}</td>
                  <td>
                    <span className={`sys-diag-badge status-${item.status}`}>
                      {item.status === "ok" ? "正常" : item.status === "warn" ? "警告" : "异常"}
                    </span>
                  </td>
                  <td>{item.message}</td>
                  <td className="sys-muted">{item.checkedAt}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );

  const renderMaintenance = () => (
    <div className="sys-config-section">
      <h3 className="sys-config-section-title">系统维护</h3>
      <div className="sys-maint-grid">
        <div className="sys-maint-item">
          <h4>清理临时文件</h4>
          <p className="sys-muted">释放扫描过程中产生的临时缓存。</p>
          <button type="button" className="sys-tool-btn" onClick={() => handleMaintenance("temp")}>
            执行
          </button>
        </div>
        <div className="sys-maint-item">
          <h4>清理历史日志</h4>
          <p className="sys-muted">删除 30 天前的任务与扫描日志。</p>
          <button type="button" className="sys-tool-btn" onClick={() => handleMaintenance("logs")}>
            执行
          </button>
        </div>
        <div className="sys-maint-item">
          <h4>重建索引</h4>
          <p className="sys-muted">重建任务与报告检索索引。</p>
          <button type="button" className="sys-tool-btn" onClick={() => handleMaintenance("index")}>
            执行
          </button>
        </div>
        <div className="sys-maint-item">
          <h4>重启网关服务</h4>
          <p className="sys-muted">重启 Web 控制台与 API 网关（模拟）。</p>
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={() => handleMaintenance("restart")}>
            重启
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <section id="view-system-service" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-config-tabs">
          {SERVICE_TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sys-config-tab${tab === item.id ? " active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="sys-config-body">
          {tab === "upgrade" ? renderUpgrade() : null}
          {tab === "diagnosis" ? renderDiagnosis() : null}
          {tab === "maintenance" ? renderMaintenance() : null}
        </div>
      </div>

      <HistoryDialog open={historyOpen} items={data?.history || []} onClose={() => setHistoryOpen(false)} />
    </section>
  );
}
