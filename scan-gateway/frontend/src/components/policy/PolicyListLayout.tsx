import type { ReactNode } from "react";
import { Pager } from "@/components/common/Pager";

interface PolicyListLayoutProps {
  categories: readonly string[];
  category: string;
  onCategoryChange: (value: string) => void;
  query: string;
  onQueryChange: (value: string) => void;
  searchOpen: boolean;
  onSearchToggle: () => void;
  pageSize: number;
  onPageSizeChange: (value: number) => void;
  total: number;
  page: number;
  onPageChange: (value: number) => void;
  createLabel: string;
  onCreate: () => void;
  searchPlaceholder: string;
  hideCategoryPane?: boolean;
  header?: ReactNode;
  footer?: ReactNode;
  children: ReactNode;
}

export function PolicyListLayout({
  categories,
  category,
  onCategoryChange,
  query,
  onQueryChange,
  searchOpen,
  onSearchToggle,
  pageSize,
  onPageSizeChange,
  total,
  page,
  onPageChange,
  createLabel,
  onCreate,
  searchPlaceholder,
  hideCategoryPane = false,
  header,
  footer,
  children,
}: PolicyListLayoutProps) {
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);

  return (
    <div className={`tpl-body${hideCategoryPane ? " tpl-body-no-cat" : ""}`}>
      {!hideCategoryPane ? (
        <aside className="tpl-category-pane">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              className={`tpl-category-item${category === item ? " active" : ""}`}
              onClick={() => onCategoryChange(item)}
            >
              {item}
            </button>
          ))}
        </aside>
      ) : null}

      <div className="tpl-content">
        {header ?? (
          <>
            <div className="tpl-toolbar">
              <div className="tpl-toolbar-left">
                <button type="button" className="tpl-tool-btn" onClick={onSearchToggle}>
                  查询
                </button>
                <select className="tpl-select" value={pageSize} onChange={(e) => onPageSizeChange(Number(e.target.value))}>
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                </select>
                <span className="tpl-total">共 {total} 条</span>
                <Pager total={total} pageSize={pageSize} page={currentPage} onPageChange={onPageChange} />
              </div>
              <button type="button" className="tpl-tool-btn tpl-tool-primary" onClick={onCreate}>
                {createLabel}
              </button>
            </div>

            {searchOpen ? (
              <div className="tpl-search-bar">
                <input type="search" placeholder={searchPlaceholder} value={query} onChange={(e) => onQueryChange(e.target.value)} />
              </div>
            ) : null}
          </>
        )}

        <div className="tpl-table-wrap">{children}</div>

        {footer}
      </div>
    </div>
  );
}

export function PolicyEmptyRow({ colSpan }: { colSpan: number }) {
  return (
    <tr>
      <td colSpan={colSpan} className="tpl-empty">
        <span className="tpl-empty-icon">i</span>
        无数据
      </td>
    </tr>
  );
}

export function PolicyNameCell({ name, builtin }: { name: string; builtin?: boolean }) {
  return (
    <div className="tpl-name-cell">
      <span className="tpl-name-icon">{builtin ? "系" : "自"}</span>
      <span>{name}</span>
      {builtin ? <span className="tpl-badge">内置</span> : null}
    </div>
  );
}

export function PolicyActions({
  onEdit,
  onCopy,
  onDelete,
  onDownload,
  builtin,
}: {
  onEdit: () => void;
  onCopy?: () => void;
  onDelete?: () => void;
  onDownload?: () => void;
  builtin?: boolean;
}) {
  return (
    <td className="tpl-actions">
      {onDownload ? (
        <button type="button" className="link-text" onClick={onDownload}>
          下载
        </button>
      ) : null}
      <button type="button" className="link-text" onClick={onEdit}>
        编辑
      </button>
      {onCopy ? (
        <button type="button" className="link-text" onClick={onCopy}>
          复制
        </button>
      ) : null}
      {!builtin && onDelete ? (
        <button type="button" className="link-text link-danger" onClick={onDelete}>
          删除
        </button>
      ) : null}
    </td>
  );
}
