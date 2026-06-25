import { useCallback, useEffect, useState } from "react";
import { AGENT_MODE_OPTIONS } from "@/constants/linkage";
import { loadLinkageConfig, saveAgentLinkage } from "@/lib/linkage";
import type { AgentLinkageConfig, AgentLinkageMode } from "@/types";

interface LinkageAgentViewProps {
  active: boolean;
}

export function LinkageAgentView({ active }: LinkageAgentViewProps) {
  const [draft, setDraft] = useState<AgentLinkageConfig | null>(null);

  const reload = useCallback(() => {
    setDraft({ ...loadLinkageConfig().agent });
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const handleSave = () => {
    if (!draft) return;
    saveAgentLinkage(draft);
    reload();
    alert("Agent 联动方案已保存。");
  };

  if (!draft) return null;

  return (
    <section id="view-linkage-agent" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-config-tabs">
          <button type="button" className="sys-config-tab active">
            Agent 联动方案配置
          </button>
        </div>

        <div className="linkage-body">
          <div className="linkage-info-box">
            <span className="linkage-info-icon" aria-hidden="true">
              i
            </span>
            <ol className="linkage-info-list">
              <li>solution 平台解决方案：RSAS 通过与平台接口调用 Agent 集群进行扫描</li>
              <li>standalone 单产品方案：RSAS 启用本地 Agent 服务器，注入并管理 Agent 进行扫描</li>
            </ol>
          </div>

          <div className="linkage-form-panel">
            <h3 className="linkage-form-title">Agent 联动方案配置</h3>
            <div className="linkage-radio-group">
              {AGENT_MODE_OPTIONS.map((opt) => (
                <label key={opt.value} className="radio-label linkage-radio-item">
                  <input
                    type="radio"
                    name="agent-mode"
                    checked={draft.mode === opt.value}
                    onChange={() => setDraft({ ...draft, mode: opt.value as AgentLinkageMode })}
                  />
                  {opt.label}
                </label>
              ))}
            </div>

            {draft.mode === "solution" ? (
              <label className="linkage-extra-field">
                <span>平台接口地址</span>
                <input
                  type="url"
                  value={draft.platformUrl || ""}
                  onChange={(e) => setDraft({ ...draft, platformUrl: e.target.value })}
                  placeholder="https://platform.example.com/api/agent"
                />
              </label>
            ) : (
              <label className="linkage-extra-field">
                <span>本地 Agent 服务器</span>
                <input
                  type="text"
                  value={draft.agentServerHost || ""}
                  onChange={(e) => setDraft({ ...draft, agentServerHost: e.target.value })}
                  placeholder="127.0.0.1:8443"
                />
              </label>
            )}

            <div className="linkage-form-actions">
              <button type="button" className="sys-tool-btn sys-tool-primary" onClick={handleSave}>
                确定
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
