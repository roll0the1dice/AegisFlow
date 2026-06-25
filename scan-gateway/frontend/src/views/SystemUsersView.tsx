import { useCallback, useEffect, useMemo, useState } from "react";
import { AdminUserDialog } from "@/components/dialogs/AdminUserDialog";
import {
  deleteAdminUser,
  filterAdminUsers,
  listAdminUsers,
  resetAdminPassword,
  toggleAdminStatus,
  upsertAdminUser,
} from "@/lib/system-users";
import type { AdminUser } from "@/types";

interface SystemUsersViewProps {
  active: boolean;
}

export function SystemUsersView({ active }: SystemUsersViewProps) {
  const [items, setItems] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [resetOpen, setResetOpen] = useState(false);
  const [editing, setEditing] = useState<AdminUser | null>(null);

  const reload = useCallback(() => {
    setItems(listAdminUsers());
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const filtered = useMemo(() => filterAdminUsers(items, query), [items, query]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (item: AdminUser) => {
    setEditing(item);
    setDialogOpen(true);
  };

  const openReset = (item: AdminUser) => {
    setEditing(item);
    setResetOpen(true);
  };

  const handleSave = (data: Omit<AdminUser, "id" | "updatedAt" | "builtin"> & { id?: string; password?: string }) => {
    try {
      upsertAdminUser(data);
      if (data.password && data.id) resetAdminPassword(data.id);
      reload();
    } catch (err) {
      alert(err instanceof Error ? err.message : "保存失败");
    }
  };

  const handleResetSave = (data: Omit<AdminUser, "id" | "updatedAt" | "builtin"> & { id?: string; password?: string }) => {
    if (data.id && data.password) {
      resetAdminPassword(data.id);
      alert(`已重置「${data.account}」的密码（模拟）。`);
      reload();
    }
  };

  const renderTable = () => (
    <table className="sys-table sys-user-table">
      <thead>
        <tr>
          <th className="col-type">类型</th>
          <th>管理员账号</th>
          <th>管理员姓名</th>
          <th>角色</th>
          <th>用户状态</th>
          <th className="col-actions">操作</th>
        </tr>
      </thead>
      <tbody>
        {filtered.length ? (
          filtered.map((item) => (
            <tr key={item.id}>
              <td className="col-type">
                <span className="sys-user-type-icon" aria-hidden="true" />
              </td>
              <td>{item.account}</td>
              <td>{item.displayName}</td>
              <td>{item.role}</td>
              <td>
                <button
                  type="button"
                  className={`sys-user-status${item.status === "active" ? " active" : " disabled"}`}
                  title={item.status === "active" ? "启用" : "禁用"}
                  disabled={item.account === "admin"}
                  onClick={() => {
                    const next = toggleAdminStatus(item.id);
                    if (next) reload();
                  }}
                >
                  {item.status === "active" ? "✓" : "−"}
                </button>
              </td>
              <td className="sys-user-actions">
                <button type="button" className="tpl-icon-btn" title="编辑" onClick={() => openEdit(item)}>
                  ✎
                </button>
                {item.account !== "admin" ? (
                  <button type="button" className="tpl-icon-btn" title="重置密码" onClick={() => openReset(item)}>
                    钥
                  </button>
                ) : null}
                {!item.builtin ? (
                  <button
                    type="button"
                    className="tpl-icon-btn tpl-icon-danger"
                    title="删除"
                    onClick={() => {
                      if (confirm(`删除管理员「${item.account}」？`)) {
                        deleteAdminUser(item.id);
                        reload();
                      }
                    }}
                  >
                    ×
                  </button>
                ) : null}
              </td>
            </tr>
          ))
        ) : (
          <tr>
            <td colSpan={6} className="sys-muted" style={{ textAlign: "center", padding: 32 }}>
              无数据
            </td>
          </tr>
        )}
      </tbody>
    </table>
  );

  return (
    <section id="view-system-users" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-config-tabs">
          <button type="button" className="sys-config-tab active">
            管理员列表
          </button>
        </div>

        <div className="sys-user-toolbar">
          <input
            type="search"
            className="sys-user-search"
            placeholder="搜索账号 / 姓名 / 角色"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={openCreate}>
            添加
          </button>
        </div>

        <div className="sys-user-table-wrap">{renderTable()}</div>

        <div className="sys-user-footer">
          <span className="sys-muted">共 {filtered.length} 条</span>
          <button type="button" className="sys-tool-btn sys-tool-primary" onClick={openCreate}>
            添加
          </button>
        </div>
      </div>

      <AdminUserDialog
        open={dialogOpen}
        initial={editing}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
      <AdminUserDialog
        open={resetOpen}
        initial={editing}
        resetPassword
        onClose={() => setResetOpen(false)}
        onSave={handleResetSave}
      />
    </section>
  );
}
