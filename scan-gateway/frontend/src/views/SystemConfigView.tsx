import { useCallback, useEffect, useState } from "react";
import { NicEditDialog } from "@/components/dialogs/NicEditDialog";
import {
  loadSystemConfig,
  resetNetworkInterface,
  saveDnsConfig,
  saveHostsConfig,
  saveRoutes,
  saveSystemSettings,
  saveTaskSettings,
  updateNetworkInterface,
} from "@/lib/system-config";
import type { DnsConfig, NetworkInterface, RouteEntry, SystemConfigData, SystemSettings, TaskSettings } from "@/types";

interface SystemConfigViewProps {
  active: boolean;
}

type ConfigTab = "network" | "route" | "system" | "task";

const CONFIG_TABS: { id: ConfigTab; label: string }[] = [
  { id: "network", label: "网卡" },
  { id: "route", label: "路由配置" },
  { id: "system", label: "系统配置" },
  { id: "task", label: "任务配置" },
];

export function SystemConfigView({ active }: SystemConfigViewProps) {
  const [tab, setTab] = useState<ConfigTab>("network");
  const [config, setConfig] = useState<SystemConfigData | null>(null);
  const [dnsDraft, setDnsDraft] = useState<DnsConfig>({ primary: "", secondary: "", domainList: "" });
  const [hostsDraft, setHostsDraft] = useState("");
  const [systemDraft, setSystemDraft] = useState<SystemSettings | null>(null);
  const [taskDraft, setTaskDraft] = useState<TaskSettings | null>(null);
  const [routesDraft, setRoutesDraft] = useState<RouteEntry[]>([]);
  const [nicDialog, setNicDialog] = useState<{ open: boolean; item: NetworkInterface | null }>({ open: false, item: null });

  const reload = useCallback(() => {
    const data = loadSystemConfig();
    setConfig(data);
    setDnsDraft({ ...data.dns });
    setHostsDraft(data.hosts);
    setSystemDraft({ ...data.system });
    setTaskDraft({ ...data.task });
    setRoutesDraft(data.routes.map((item) => ({ ...item })));
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const handleSaveDns = () => {
    saveDnsConfig(dnsDraft);
    reload();
    alert("DNS 配置已保存。");
  };

  const handleSaveHosts = () => {
    saveHostsConfig(hostsDraft);
    reload();
    alert("hosts 配置已保存。");
  };

  const handleSaveSystem = () => {
    if (!systemDraft) return;
    saveSystemSettings(systemDraft);
    reload();
    alert("系统配置已保存。");
  };

  const handleSaveTask = () => {
    if (!taskDraft) return;
    saveTaskSettings(taskDraft);
    reload();
    alert("任务配置已保存。");
  };

  const handleSaveRoutes = () => {
    saveRoutes(routesDraft);
    reload();
    alert("路由配置已保存。");
  };

  const renderNetwork = () => (
    <>
      <div className="sys-config-section">
        <h3 className="sys-config-section-title">本机网口配置</h3>
        <div className="sys-table-wrap">
          <table className="sys-table sys-nic-table">
            <thead>
              <tr>
                <th>接口</th>
                <th>IPv4 地址</th>
                <th>IPv4 子网掩码</th>
                <th>IPv4 网关</th>
                <th>IPv6 地址/前缀</th>
                <th>IPv6 网关</th>
                <th>网卡模式</th>
                <th>连接速率</th>
                <th className="col-actions">操作</th>
              </tr>
            </thead>
            <tbody>
              {config?.interfaces.map((item) => (
                <tr key={item.id}>
                  <td>
                    <span className={`sys-nic-dot${item.active ? " active" : ""}`} aria-hidden="true" />
                    {item.name}
                  </td>
                  <td>{item.ipv4 || "—"}</td>
                  <td>{item.ipv4Mask || "—"}</td>
                  <td>{item.ipv4Gateway || "—"}</td>
                  <td>{item.ipv6 || "/"}</td>
                  <td>{item.ipv6Gateway || "/"}</td>
                  <td>{item.mode || "auto"}</td>
                  <td>{item.speed || "—"}</td>
                  <td className="sys-nic-actions">
                    <button type="button" className="tpl-icon-btn" title="编辑" onClick={() => setNicDialog({ open: true, item })}>
                      ✎
                    </button>
                    <button
                      type="button"
                      className="tpl-icon-btn"
                      title="重置"
                      onClick={() => {
                        resetNetworkInterface(item.id);
                        reload();
                      }}
                    >
                      ↻
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <div className="sys-config-section">
        <h3 className="sys-config-section-title">DNS 服务器配置</h3>
        <div className="sys-form-grid">
          <label>
            <span>首选 DNS 服务器</span>
            <input type="text" value={dnsDraft.primary} onChange={(e) => setDnsDraft((d) => ({ ...d, primary: e.target.value }))} />
            <span className="field-hint">例: 114.114.114.114</span>
          </label>
          <label>
            <span>备选 DNS 服务器</span>
            <input type="text" value={dnsDraft.secondary} onChange={(e) => setDnsDraft((d) => ({ ...d, secondary: e.target.value }))} />
            <span className="field-hint">例: 202.96.68.128</span>
          </label>
          <label className="sys-form-full">
            <span>域名控制列表</span>
            <textarea rows={4} value={dnsDraft.domainList} onChange={(e) => setDnsDraft((d) => ({ ...d, domainList: e.target.value }))} />
          </label>
        </div>
        <div className="sys-form-actions">
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveDns}>
            确定
          </button>
        </div>
      </div>

      <div className="sys-config-section">
        <h3 className="sys-config-section-title">系统 hosts 配置</h3>
        <div className="sys-form-grid">
          <label className="sys-form-full">
            <span>hosts 配置</span>
            <textarea rows={6} value={hostsDraft} onChange={(e) => setHostsDraft(e.target.value)} />
            <span className="field-hint">每行一条，格式：IP 地址 主机名</span>
          </label>
        </div>
        <div className="sys-form-actions">
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveHosts}>
            确定
          </button>
        </div>
      </div>
    </>
  );

  const renderRoute = () => (
    <div className="sys-config-section">
      <h3 className="sys-config-section-title">路由表</h3>
      <div className="sys-table-wrap">
        <table className="sys-table">
          <thead>
            <tr>
              <th>目标网段</th>
              <th>网关</th>
              <th>接口</th>
              <th>跃点数</th>
            </tr>
          </thead>
          <tbody>
            {routesDraft.map((row, index) => (
              <tr key={row.id}>
                <td>
                  <input
                    type="text"
                    className="sys-inline-input"
                    value={row.destination}
                    onChange={(e) =>
                      setRoutesDraft((prev) => prev.map((item, i) => (i === index ? { ...item, destination: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    className="sys-inline-input"
                    value={row.gateway}
                    onChange={(e) =>
                      setRoutesDraft((prev) => prev.map((item, i) => (i === index ? { ...item, gateway: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    className="sys-inline-input"
                    value={row.interface}
                    onChange={(e) =>
                      setRoutesDraft((prev) => prev.map((item, i) => (i === index ? { ...item, interface: e.target.value } : item)))
                    }
                  />
                </td>
                <td>
                  <input
                    type="text"
                    className="sys-inline-input"
                    value={row.metric}
                    onChange={(e) =>
                      setRoutesDraft((prev) => prev.map((item, i) => (i === index ? { ...item, metric: e.target.value } : item)))
                    }
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="sys-form-actions">
        <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveRoutes}>
          确定
        </button>
      </div>
    </div>
  );

  const renderSystem = () =>
    systemDraft ? (
      <div className="sys-config-section">
        <h3 className="sys-config-section-title">系统参数</h3>
        <div className="sys-form-grid">
          <label>
            <span>主机名</span>
            <input type="text" value={systemDraft.hostname} onChange={(e) => setSystemDraft({ ...systemDraft, hostname: e.target.value })} />
          </label>
          <label>
            <span>时区</span>
            <input type="text" value={systemDraft.timezone} onChange={(e) => setSystemDraft({ ...systemDraft, timezone: e.target.value })} />
          </label>
          <label>
            <span>NTP 服务器</span>
            <input type="text" value={systemDraft.ntpServer} onChange={(e) => setSystemDraft({ ...systemDraft, ntpServer: e.target.value })} />
          </label>
          <label>
            <span>界面语言</span>
            <select value={systemDraft.language} onChange={(e) => setSystemDraft({ ...systemDraft, language: e.target.value })}>
              <option value="zh-CN">简体中文</option>
              <option value="en-US">English</option>
            </select>
          </label>
          <label>
            <span>会话超时（分钟）</span>
            <input
              type="number"
              min={5}
              max={480}
              value={systemDraft.sessionTimeout}
              onChange={(e) => setSystemDraft({ ...systemDraft, sessionTimeout: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="sys-form-actions">
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveSystem}>
            确定
          </button>
        </div>
      </div>
    ) : null;

  const renderTask = () =>
    taskDraft ? (
      <div className="sys-config-section">
        <h3 className="sys-config-section-title">扫描任务参数</h3>
        <div className="sys-form-grid">
          <label>
            <span>最大并发任务数</span>
            <input
              type="number"
              min={1}
              max={20}
              value={taskDraft.maxConcurrent}
              onChange={(e) => setTaskDraft({ ...taskDraft, maxConcurrent: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>默认超时（秒）</span>
            <input
              type="number"
              min={60}
              value={taskDraft.defaultTimeout}
              onChange={(e) => setTaskDraft({ ...taskDraft, defaultTimeout: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>结果保留天数</span>
            <input
              type="number"
              min={7}
              value={taskDraft.resultRetentionDays}
              onChange={(e) => setTaskDraft({ ...taskDraft, resultRetentionDays: Number(e.target.value) })}
            />
          </label>
          <label>
            <span>失败自动重试</span>
            <select
              value={taskDraft.autoRetry ? "1" : "0"}
              onChange={(e) => setTaskDraft({ ...taskDraft, autoRetry: e.target.value === "1" })}
            >
              <option value="0">否</option>
              <option value="1">是</option>
            </select>
          </label>
          <label>
            <span>重试次数</span>
            <input
              type="number"
              min={0}
              max={5}
              value={taskDraft.retryCount}
              onChange={(e) => setTaskDraft({ ...taskDraft, retryCount: Number(e.target.value) })}
            />
          </label>
        </div>
        <div className="sys-form-actions">
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSaveTask}>
            确定
          </button>
        </div>
      </div>
    ) : null;

  return (
    <section id="view-system-config" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-config-tabs">
          {CONFIG_TABS.map((item) => (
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
          {tab === "network" ? renderNetwork() : null}
          {tab === "route" ? renderRoute() : null}
          {tab === "system" ? renderSystem() : null}
          {tab === "task" ? renderTask() : null}
        </div>
      </div>

      <NicEditDialog
        open={nicDialog.open}
        initial={nicDialog.item}
        onClose={() => setNicDialog({ open: false, item: null })}
        onSave={(item) => {
          updateNetworkInterface(item);
          reload();
        }}
      />
    </section>
  );
}
