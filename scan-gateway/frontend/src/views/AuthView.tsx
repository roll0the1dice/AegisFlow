import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Pager } from "@/components/common/Pager";
import { CredentialDialog } from "@/components/dialogs/CredentialDialog";
import {
  deleteCredentials,
  downloadCredentialTemplate,
  filterCredentials,
  listCredentials,
  parseCredentialCsv,
  upsertCredential,
} from "@/lib/auth-credentials";
import type { AuthCredential } from "@/types";

interface AuthViewProps {
  active: boolean;
}

export function AuthView({ active }: AuthViewProps) {
  const [items, setItems] = useState<AuthCredential[]>([]);
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<AuthCredential | null>(null);
  const [batchOpen, setBatchOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const reload = useCallback(() => {
    setItems(listCredentials());
  }, []);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  const filtered = useMemo(() => filterCredentials(items, query), [items, query]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageItems = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  useEffect(() => {
    setPage(1);
  }, [query, pageSize]);

  const openCreate = () => {
    setEditing(null);
    setDialogOpen(true);
  };

  const openEdit = (item: AuthCredential) => {
    setEditing(item);
    setDialogOpen(true);
  };

  const handleSave = (data: Omit<AuthCredential, "id" | "updatedAt"> & { id?: string }) => {
    upsertCredential(data);
    reload();
    setSelected(new Set());
  };

  const deleteSelected = () => {
    const ids = [...selected];
    if (!ids.length) {
      alert("请先选择要删除的凭据。");
      return;
    }
    if (!confirm(`确定删除选中的 ${ids.length} 条认证凭据？`)) return;
    deleteCredentials(ids);
    reload();
    setSelected(new Set());
    setBatchOpen(false);
  };

  const handleImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseCredentialCsv(text);
      if (!parsed.length) {
        alert("未解析到有效数据，请检查 CSV 格式。");
        return;
      }
      parsed.forEach((row) => upsertCredential(row));
      reload();
      alert(`成功导入 ${parsed.length} 条凭据。`);
    } catch {
      alert("导入失败，请检查文件格式。");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  };

  const toolbar = (position: "top" | "bottom") => (
    <div className={`auth-toolbar auth-toolbar-${position}`}>
      <div className="auth-toolbar-left">
        {position === "top" ? (
          <button type="button" className="auth-tool-btn" onClick={() => setSearchOpen((v) => !v)}>
            查询
          </button>
        ) : null}
        <select
          className="auth-select"
          value={pageSize}
          onChange={(e) => setPageSize(Number(e.target.value))}
        >
          <option value={25}>25</option>
          <option value={50}>50</option>
          <option value={100}>100</option>
        </select>
        <span className="auth-total">共 {filtered.length} 条</span>
        <Pager total={filtered.length} pageSize={pageSize} page={currentPage} onPageChange={setPage} />
      </div>
      <div className="auth-toolbar-right">
        <div className={`auth-batch-wrap${batchOpen ? " open" : ""}`}>
          <button type="button" className="auth-tool-btn" onClick={() => setBatchOpen((v) => !v)}>
            批量操作 ▾
          </button>
          {batchOpen ? (
            <div className="auth-batch-menu">
              <button type="button" onClick={deleteSelected}>
                删除选中
              </button>
            </div>
          ) : null}
        </div>
        <button type="button" className="auth-tool-btn auth-tool-primary" onClick={openCreate}>
          添加主机
        </button>
      </div>
    </div>
  );

  return (
    <section id="view-auth" className={`view${active ? " active" : ""}`}>
      <div className="auth-page-shell">
        <div className="auth-tabs">
          <button type="button" className="auth-tab active">
            认证凭据
          </button>
        </div>

        {toolbar("top")}

        {searchOpen ? (
          <div className="auth-search-bar">
            <input
              type="search"
              placeholder="按 IP / 协议 / 用户名搜索"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
        ) : null}

        <div className="auth-table-wrap">
          <table className="auth-table">
            <thead>
              <tr>
                <th className="col-check">
                  <input
                    type="checkbox"
                    checked={pageItems.length > 0 && pageItems.every((item) => selected.has(item.id))}
                    onChange={(e) =>
                      setSelected(e.target.checked ? new Set(pageItems.map((item) => item.id)) : new Set())
                    }
                  />
                </th>
                <th>IP</th>
                <th>登录协议</th>
                <th>登录端口</th>
                <th>用户名</th>
                <th>操作</th>
              </tr>
            </thead>
            <tbody>
              {pageItems.length ? (
                pageItems.map((item) => (
                  <tr key={item.id} className={selected.has(item.id) ? "row-selected" : undefined}>
                    <td className="col-check">
                      <input
                        type="checkbox"
                        checked={selected.has(item.id)}
                        onChange={(e) => {
                          setSelected((prev) => {
                            const next = new Set(prev);
                            if (e.target.checked) next.add(item.id);
                            else next.delete(item.id);
                            return next;
                          });
                        }}
                      />
                    </td>
                    <td>{item.ip}</td>
                    <td>{item.protocol}</td>
                    <td>{item.port}</td>
                    <td>{item.username}</td>
                    <td className="auth-row-actions">
                      <button type="button" className="link-text" onClick={() => openEdit(item)}>
                        编辑
                      </button>
                      <button
                        type="button"
                        className="link-text link-danger"
                        onClick={() => {
                          if (confirm(`删除 ${item.ip} 的凭据？`)) {
                            deleteCredentials([item.id]);
                            reload();
                          }
                        }}
                      >
                        删除
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="auth-empty">
                    <span className="auth-empty-icon">i</span>
                    无数据
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {toolbar("bottom")}

        <div className="auth-import-bar">
          <span className="auth-import-label">批量导入</span>
          <input ref={fileRef} type="file" accept=".csv,text/csv" className="auth-import-file" />
          <button type="button" className="auth-tool-btn" onClick={() => fileRef.current?.click()}>
            浏览…
          </button>
          <button
            type="button"
            className="auth-tool-btn auth-tool-primary"
            onClick={() => handleImport(fileRef.current?.files?.[0] || null)}
          >
            导入
          </button>
          <button type="button" className="link-text" onClick={downloadCredentialTemplate}>
            CSV 模板下载
          </button>
          <span className="hint auth-import-hint">凭据保存在浏览器本地，仅用于扫描任务配置参考。</span>
        </div>
      </div>

      <CredentialDialog
        open={dialogOpen}
        initial={editing}
        onClose={() => setDialogOpen(false)}
        onSave={handleSave}
      />
    </section>
  );
}
