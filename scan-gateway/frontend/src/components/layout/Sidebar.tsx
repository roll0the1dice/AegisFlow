import type { ViewId } from "@/types";

const NAV_ITEMS: { id: ViewId; label: string; disabled?: boolean }[] = [
  { id: "new-task", label: "新建任务" },
  { id: "tasks", label: "任务列表" },
  { id: "reports", label: "报表导出" },
  { id: "dashboard", label: "仪表盘" },
  { id: "alerts", label: "告警管理" },
  { id: "assets", label: "资产管理" },
];

interface SidebarProps {
  activeView: ViewId;
  onNavigate: (view: ViewId) => void;
}

export function Sidebar({ activeView, onNavigate }: SidebarProps) {
  return (
    <aside className="sidebar">
      <nav className="nav-primary">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`nav-item${activeView === item.id ? " active" : ""}`}
            onClick={() => onNavigate(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>
      <div className="nav-group">
        <div className="nav-group-title">系统</div>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "auth" ? " active" : ""}`}
          onClick={() => onNavigate("auth")}
        >
          认证管理
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "templates" ? " active" : ""}`}
          onClick={() => onNavigate("templates")}
        >
          模板管理
        </button>
      </div>
      <div className="nav-group">
        <div className="nav-group-title">系统管理</div>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "system-status" ? " active" : ""}`}
          onClick={() => onNavigate("system-status")}
        >
          状态
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "system-config" ? " active" : ""}`}
          onClick={() => onNavigate("system-config")}
        >
          配置
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "system-service" ? " active" : ""}`}
          onClick={() => onNavigate("system-service")}
        >
          服务
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "system-users" ? " active" : ""}`}
          onClick={() => onNavigate("system-users")}
        >
          用户
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "system-tools" ? " active" : ""}`}
          onClick={() => onNavigate("system-tools")}
        >
          常用工具
        </button>
      </div>
      <div className="nav-group">
        <div className="nav-group-title">联动管理</div>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "linkage-security" ? " active" : ""}`}
          onClick={() => onNavigate("linkage-security")}
        >
          安全中心
        </button>
        <button
          type="button"
          className={`nav-item nav-sub${activeView === "linkage-agent" ? " active" : ""}`}
          onClick={() => onNavigate("linkage-agent")}
        >
          Agent 联动
        </button>
      </div>
    </aside>
  );
}
