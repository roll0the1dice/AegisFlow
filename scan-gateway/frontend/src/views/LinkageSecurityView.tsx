import { useCallback, useEffect, useState } from "react";
import { loadLinkageConfig, saveSecurityCenter } from "@/lib/linkage";
import type { SecurityCenterConfig } from "@/types";

interface LinkageSecurityViewProps {
  active: boolean;
}

export function LinkageSecurityView({ active }: LinkageSecurityViewProps) {
  const [draft, setDraft] = useState<SecurityCenterConfig | null>(null);

  const reload = useCallback(() => {
    setDraft({ ...loadLinkageConfig().security });
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const handleSave = () => {
    if (!draft) return;
    if (draft.enabled && !draft.apiUrl.trim()) {
      alert("启用联动时请填写 API 地址。");
      return;
    }
    saveSecurityCenter(draft);
    reload();
    alert("安全中心联动配置已保存。");
  };

  if (!draft) return null;

  return (
    <section id="view-linkage-security" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-config-tabs">
          <button type="button" className="sys-config-tab active">
            安全中心联动配置
          </button>
        </div>

        <div className="linkage-body">
          <div className="linkage-info-box">
            <span className="linkage-info-icon" aria-hidden="true">
              i
            </span>
            <p className="linkage-info-text">
              配置与安全运营中心（SOC）的联动，将漏洞、告警与资产变更事件推送至外部平台。
            </p>
          </div>

          <div className="linkage-form-panel linkage-form-panel-wide">
            <label className="checkbox-label linkage-enable-row">
              <input
                type="checkbox"
                checked={draft.enabled}
                onChange={(e) => setDraft({ ...draft, enabled: e.target.checked })}
              />
              启用安全中心联动
            </label>

            <div className="sys-form-grid">
              <label>
                <span>平台名称</span>
                <input
                  type="text"
                  value={draft.platformName}
                  onChange={(e) => setDraft({ ...draft, platformName: e.target.value })}
                />
              </label>
              <label>
                <span>API 地址</span>
                <input
                  type="url"
                  value={draft.apiUrl}
                  onChange={(e) => setDraft({ ...draft, apiUrl: e.target.value })}
                  placeholder="https://soc.example.com/api/v1/events"
                />
              </label>
              <label className="sys-form-full">
                <span>API Key</span>
                <input
                  type="password"
                  value={draft.apiKey}
                  onChange={(e) => setDraft({ ...draft, apiKey: e.target.value })}
                  placeholder="可选"
                  autoComplete="off"
                />
              </label>
            </div>

            <fieldset className="sys-fieldset">
              <legend>同步内容</legend>
              <div className="linkage-sync-checks">
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={draft.syncVuln}
                    onChange={(e) => setDraft({ ...draft, syncVuln: e.target.checked })}
                  />
                  漏洞事件
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={draft.syncAlert}
                    onChange={(e) => setDraft({ ...draft, syncAlert: e.target.checked })}
                  />
                  告警事件
                </label>
                <label className="checkbox-label">
                  <input
                    type="checkbox"
                    checked={draft.syncAsset}
                    onChange={(e) => setDraft({ ...draft, syncAsset: e.target.checked })}
                  />
                  资产变更
                </label>
              </div>
            </fieldset>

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
