import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ASSET_TAG_CATEGORIES, VULN_TEMPLATE_CATEGORIES } from "@/constants/templates";
import {
  HARDENING_TOOL_CATEGORIES,
  PASSWORD_DICT_CATEGORIES,
  PORT_LIST_CATEGORIES,
  REPORT_TEMPLATE_CATEGORIES,
} from "@/constants/policy-items";
import { PolicyActions, PolicyEmptyRow, PolicyListLayout, PolicyNameCell } from "@/components/policy/PolicyListLayout";
import { HardeningToolDialog } from "@/components/dialogs/HardeningToolDialog";
import { PasswordDictDialog } from "@/components/dialogs/PasswordDictDialog";
import { PortListDialog } from "@/components/dialogs/PortListDialog";
import { ReportTemplateDialog } from "@/components/dialogs/ReportTemplateDialog";
import { TemplateDialog } from "@/components/dialogs/TemplateDialog";
import {
  copyHardeningTool,
  deleteHardeningTool,
  downloadHardeningTool,
  filterHardeningTools,
  listHardeningTools,
  upsertHardeningTool,
} from "@/lib/hardening-tools";
import {
  copyPasswordDict,
  deletePasswordDict,
  downloadPasswordDictTemplate,
  exportPasswordDict,
  filterPasswordDicts,
  listPasswordDicts,
  parsePasswordDictText,
  upsertPasswordDict,
} from "@/lib/password-dicts";
import { copyPortList, deletePortList, filterPortLists, listPortLists, upsertPortList } from "@/lib/port-lists";
import {
  copyReportTemplate,
  deleteReportTemplate,
  filterReportTemplates,
  listReportTemplates,
  upsertReportTemplate,
} from "@/lib/report-templates";
import { copyTemplate, deleteTemplate, filterTemplates, listTemplates, upsertTemplate } from "@/lib/templates";
import type { HardeningTool, PasswordDictionary, PolicyTemplate, PortListProfile, ReportTemplateItem, TemplateKind } from "@/types";

interface TemplatesViewProps {
  active: boolean;
}

type MainTab = "vuln" | "asset-tag" | "report" | "password" | "port" | "hardening";
type AssetSubTab = "asset-tag" | "asset-library";

const MAIN_TABS: { id: MainTab; label: string }[] = [
  { id: "vuln", label: "漏洞模板" },
  { id: "asset-tag", label: "资产标记库模板" },
  { id: "report", label: "报表模板" },
  { id: "password", label: "密码字典" },
  { id: "port", label: "端口列表" },
  { id: "hardening", label: "离线加固工具" },
];

const FORMAT_LABEL: Record<string, string> = {
  html: "HTML",
  pdf: "PDF",
  word: "Word",
  excel: "Excel",
};

function defaultCategory(tab: MainTab): string {
  if (tab === "asset-tag") return ASSET_TAG_CATEGORIES[0];
  if (tab === "report") return REPORT_TEMPLATE_CATEGORIES[0];
  if (tab === "password") return PASSWORD_DICT_CATEGORIES[0];
  if (tab === "port") return PORT_LIST_CATEGORIES[0];
  if (tab === "hardening") return HARDENING_TOOL_CATEGORIES[0];
  return VULN_TEMPLATE_CATEGORIES[0];
}

function categoriesForTab(tab: MainTab): readonly string[] {
  if (tab === "vuln") return VULN_TEMPLATE_CATEGORIES;
  if (tab === "asset-tag") return ASSET_TAG_CATEGORIES;
  if (tab === "report") return REPORT_TEMPLATE_CATEGORIES;
  if (tab === "password") return PASSWORD_DICT_CATEGORIES;
  if (tab === "port") return PORT_LIST_CATEGORIES;
  return HARDENING_TOOL_CATEGORIES;
}

function createLabelForTab(tab: MainTab): string {
  if (tab === "password") return "新建字典";
  if (tab === "port") return "新建端口列表";
  if (tab === "hardening") return "新增加固工具";
  if (tab === "report") return "新建报表模板";
  return "新建模板";
}

function searchPlaceholderForTab(tab: MainTab): string {
  if (tab === "password") return "搜索字典名称 / 描述";
  if (tab === "port") return "搜索端口列表名称 / 端口";
  if (tab === "hardening") return "搜索工具名称 / 平台";
  if (tab === "report") return "搜索报表模板名称 / 描述";
  return "搜索模板名称 / 描述";
}

export function TemplatesView({ active }: TemplatesViewProps) {
  const [mainTab, setMainTab] = useState<MainTab>("vuln");
  const [assetSubTab, setAssetSubTab] = useState<AssetSubTab>("asset-tag");
  const [category, setCategory] = useState(defaultCategory("vuln"));
  const [query, setQuery] = useState("");
  const [searchOpen, setSearchOpen] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);

  const [vulnItems, setVulnItems] = useState<PolicyTemplate[]>([]);
  const [reportItems, setReportItems] = useState<ReportTemplateItem[]>([]);
  const [passwordItems, setPasswordItems] = useState<PasswordDictionary[]>([]);
  const [portItems, setPortItems] = useState<PortListProfile[]>([]);
  const [hardeningItems, setHardeningItems] = useState<HardeningTool[]>([]);

  const [templateDialog, setTemplateDialog] = useState<{ open: boolean; item: PolicyTemplate | null }>({ open: false, item: null });
  const [reportDialog, setReportDialog] = useState<{ open: boolean; item: ReportTemplateItem | null }>({ open: false, item: null });
  const [passwordDialog, setPasswordDialog] = useState<{ open: boolean; item: PasswordDictionary | null }>({ open: false, item: null });
  const [portDialog, setPortDialog] = useState<{ open: boolean; item: PortListProfile | null }>({ open: false, item: null });
  const [hardeningDialog, setHardeningDialog] = useState<{ open: boolean; item: HardeningTool | null }>({ open: false, item: null });

  const fileRef = useRef<HTMLInputElement>(null);

  const currentKind: TemplateKind =
    mainTab === "vuln" ? "vuln" : assetSubTab === "asset-library" ? "asset-library" : "asset-tag";

  const reload = useCallback(() => {
    if (mainTab === "vuln" || mainTab === "asset-tag") {
      setVulnItems(listTemplates(currentKind));
    } else if (mainTab === "report") {
      setReportItems(listReportTemplates());
    } else if (mainTab === "password") {
      setPasswordItems(listPasswordDicts());
    } else if (mainTab === "port") {
      setPortItems(listPortLists());
    } else if (mainTab === "hardening") {
      setHardeningItems(listHardeningTools());
    }
  }, [mainTab, currentKind]);

  useEffect(() => {
    if (active) reload();
  }, [active, reload]);

  useEffect(() => {
    setCategory(defaultCategory(mainTab));
    setPage(1);
    setQuery("");
    setSearchOpen(false);
  }, [mainTab, assetSubTab]);

  useEffect(() => {
    reload();
  }, [reload]);

  useEffect(() => {
    setPage(1);
  }, [query, category, pageSize, mainTab, assetSubTab]);

  const filteredVuln = useMemo(
    () => filterTemplates(vulnItems, category, query),
    [vulnItems, category, query],
  );
  const filteredReport = useMemo(
    () => filterReportTemplates(reportItems, category, query),
    [reportItems, category, query],
  );
  const filteredPassword = useMemo(
    () => filterPasswordDicts(passwordItems, category, query),
    [passwordItems, category, query],
  );
  const filteredPort = useMemo(
    () => filterPortLists(portItems, category, query),
    [portItems, category, query],
  );
  const filteredHardening = useMemo(
    () => filterHardeningTools(hardeningItems, category, query),
    [hardeningItems, category, query],
  );

  const filteredCount =
    mainTab === "report"
      ? filteredReport.length
      : mainTab === "password"
        ? filteredPassword.length
        : mainTab === "port"
          ? filteredPort.length
          : mainTab === "hardening"
            ? filteredHardening.length
            : filteredVuln.length;

  const pageSlice = <T,>(items: T[]) => {
    const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
    const currentPage = Math.min(page, totalPages);
    return items.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  };

  const openCreate = () => {
    if (mainTab === "report") setReportDialog({ open: true, item: null });
    else if (mainTab === "password") setPasswordDialog({ open: true, item: null });
    else if (mainTab === "port") setPortDialog({ open: true, item: null });
    else if (mainTab === "hardening") setHardeningDialog({ open: true, item: null });
    else setTemplateDialog({ open: true, item: null });
  };

  const handlePasswordImport = async (file: File | null) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parsePasswordDictText(text);
      if (!parsed.length) {
        alert("未能解析有效密码条目。");
        return;
      }
      const importCategory = category !== "全部" ? category : "用户名";
      parsed.forEach((block) => {
        upsertPasswordDict({
          category: importCategory,
          name: block.name,
          description: `从 ${file.name} 导入`,
          entries: block.entries,
        });
      });
      reload();
      alert(`成功导入 ${parsed.length} 个密码字典。`);
    } catch {
      alert("导入失败，请检查文件格式。");
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const layoutProps = {
    categories: categoriesForTab(mainTab),
    category,
    onCategoryChange: setCategory,
    query,
    onQueryChange: setQuery,
    searchOpen,
    onSearchToggle: () => setSearchOpen((v) => !v),
    pageSize,
    onPageSizeChange: setPageSize,
    total: filteredCount,
    page,
    onPageChange: setPage,
    createLabel: createLabelForTab(mainTab),
    onCreate: openCreate,
    searchPlaceholder: searchPlaceholderForTab(mainTab),
  };

  const renderTable = () => {
    if (mainTab === "report") {
      const rows = pageSlice(filteredReport);
      return (
        <table className="tpl-table">
          <thead>
            <tr>
              <th>模板名称</th>
              <th>输出格式</th>
              <th>包含章节</th>
              <th>描述</th>
              <th className="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <PolicyNameCell name={item.name} builtin={item.builtin} />
                  </td>
                  <td>
                    <span className="tpl-format-tag">{FORMAT_LABEL[item.format] || item.format}</span>
                  </td>
                  <td className="tpl-desc-cell">{item.sections.join("、")}</td>
                  <td className="tpl-desc-cell">{item.description || "—"}</td>
                  <PolicyActions
                    builtin={item.builtin}
                    onEdit={() => setReportDialog({ open: true, item })}
                    onCopy={() => {
                      copyReportTemplate(item.id);
                      reload();
                    }}
                    onDelete={() => {
                      if (confirm(`删除报表模板「${item.name}」？`)) {
                        deleteReportTemplate(item.id);
                        reload();
                      }
                    }}
                  />
                </tr>
              ))
            ) : (
              <PolicyEmptyRow colSpan={5} />
            )}
          </tbody>
        </table>
      );
    }

    if (mainTab === "password") {
      const rows = pageSlice(filteredPassword);
      return (
        <table className="tpl-table">
          <thead>
            <tr>
              <th>字典名称</th>
              <th>词条数</th>
              <th>描述</th>
              <th className="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <PolicyNameCell name={item.name} builtin={item.builtin} />
                  </td>
                  <td>{item.wordCount.toLocaleString()}</td>
                  <td className="tpl-desc-cell">{item.description || "—"}</td>
                  <PolicyActions
                    builtin={item.builtin}
                    onDownload={() => exportPasswordDict(item)}
                    onEdit={() => setPasswordDialog({ open: true, item })}
                    onCopy={() => {
                      copyPasswordDict(item.id);
                      reload();
                    }}
                    onDelete={() => {
                      if (confirm(`删除密码字典「${item.name}」？`)) {
                        deletePasswordDict(item.id);
                        reload();
                      }
                    }}
                  />
                </tr>
              ))
            ) : (
              <PolicyEmptyRow colSpan={4} />
            )}
          </tbody>
        </table>
      );
    }

    if (mainTab === "port") {
      const rows = pageSlice(filteredPort);
      return (
        <table className="tpl-table">
          <thead>
            <tr>
              <th>列表名称</th>
              <th>端口范围</th>
              <th>端口数</th>
              <th>描述</th>
              <th className="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <PolicyNameCell name={item.name} builtin={item.builtin} />
                  </td>
                  <td>
                    <code className="tpl-port-code">{item.ports}</code>
                  </td>
                  <td>{item.portCount.toLocaleString()}</td>
                  <td className="tpl-desc-cell">{item.description || "—"}</td>
                  <PolicyActions
                    builtin={item.builtin}
                    onEdit={() => setPortDialog({ open: true, item })}
                    onCopy={() => {
                      copyPortList(item.id);
                      reload();
                    }}
                    onDelete={() => {
                      if (confirm(`删除端口列表「${item.name}」？`)) {
                        deletePortList(item.id);
                        reload();
                      }
                    }}
                  />
                </tr>
              ))
            ) : (
              <PolicyEmptyRow colSpan={5} />
            )}
          </tbody>
        </table>
      );
    }

    if (mainTab === "hardening") {
      const rows = pageSlice(filteredHardening);
      return (
        <table className="tpl-table">
          <thead>
            <tr>
              <th>工具名称</th>
              <th>适用平台</th>
              <th>版本</th>
              <th>文件大小</th>
              <th>描述</th>
              <th className="col-actions">操作</th>
            </tr>
          </thead>
          <tbody>
            {rows.length ? (
              rows.map((item) => (
                <tr key={item.id}>
                  <td>
                    <PolicyNameCell name={item.name} builtin={item.builtin} />
                  </td>
                  <td>{item.platform}</td>
                  <td>{item.version}</td>
                  <td>{item.fileSize || "—"}</td>
                  <td className="tpl-desc-cell">{item.description || "—"}</td>
                  <PolicyActions
                    builtin={item.builtin}
                    onDownload={() => downloadHardeningTool(item)}
                    onEdit={() => setHardeningDialog({ open: true, item })}
                    onCopy={() => {
                      copyHardeningTool(item.id);
                      reload();
                    }}
                    onDelete={() => {
                      if (confirm(`删除加固工具「${item.name}」？`)) {
                        deleteHardeningTool(item.id);
                        reload();
                      }
                    }}
                  />
                </tr>
              ))
            ) : (
              <PolicyEmptyRow colSpan={6} />
            )}
          </tbody>
        </table>
      );
    }

    const rows = pageSlice(filteredVuln);
    return (
      <table className="tpl-table">
        <thead>
          <tr>
            <th>模板名称</th>
            <th>描述</th>
            <th className="col-actions">操作</th>
          </tr>
        </thead>
        <tbody>
          {rows.length ? (
            rows.map((item) => (
              <tr key={item.id}>
                <td>
                  <PolicyNameCell name={item.name} builtin={item.builtin} />
                </td>
                <td className="tpl-desc-cell">{item.description || "—"}</td>
                <PolicyActions
                  builtin={item.builtin}
                  onEdit={() => setTemplateDialog({ open: true, item })}
                  onCopy={() => {
                    copyTemplate(item.id);
                    reload();
                  }}
                  onDelete={() => {
                    if (confirm(`删除模板「${item.name}」？`)) {
                      deleteTemplate(item.id);
                      reload();
                    }
                  }}
                />
              </tr>
            ))
          ) : (
            <PolicyEmptyRow colSpan={3} />
          )}
        </tbody>
      </table>
    );
  };

  const passwordFooter =
    mainTab === "password" ? (
      <div className="tpl-import-bar">
        <span className="tpl-import-label">批量导入</span>
        <button type="button" className="tpl-tool-btn" onClick={() => fileRef.current?.click()}>
          选择文件
        </button>
        <button type="button" className="tpl-tool-btn" onClick={downloadPasswordDictTemplate}>
          下载模板
        </button>
        <span className="tpl-import-hint">支持 .txt，每行一条密码；多字典可用 # 名称 分隔</span>
        <input
          ref={fileRef}
          type="file"
          accept=".txt,.csv"
          className="auth-import-file"
          onChange={(e) => void handlePasswordImport(e.target.files?.[0] || null)}
        />
      </div>
    ) : null;

  return (
    <section id="view-templates" className={`view${active ? " active" : ""}`}>
      <div className="tpl-page-shell">
        <div className="tpl-main-tabs">
          {MAIN_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              className={`tpl-main-tab${mainTab === tab.id ? " active" : ""}`}
              onClick={() => setMainTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {mainTab === "asset-tag" ? (
          <div className="tpl-sub-tabs">
            <button
              type="button"
              className={`tpl-sub-tab${assetSubTab === "asset-tag" ? " active" : ""}`}
              onClick={() => setAssetSubTab("asset-tag")}
            >
              资产标记模版
            </button>
            <button
              type="button"
              className={`tpl-sub-tab${assetSubTab === "asset-library" ? " active" : ""}`}
              onClick={() => setAssetSubTab("asset-library")}
            >
              资产标记库
            </button>
          </div>
        ) : null}

        <PolicyListLayout {...layoutProps} footer={passwordFooter}>
          {renderTable()}
        </PolicyListLayout>
      </div>

      <TemplateDialog
        open={templateDialog.open}
        kind={currentKind}
        initial={templateDialog.item}
        onClose={() => setTemplateDialog({ open: false, item: null })}
        onSave={(data) => {
          upsertTemplate(data);
          reload();
        }}
      />
      <ReportTemplateDialog
        open={reportDialog.open}
        initial={reportDialog.item}
        onClose={() => setReportDialog({ open: false, item: null })}
        onSave={(data) => {
          upsertReportTemplate(data);
          reload();
        }}
      />
      <PasswordDictDialog
        open={passwordDialog.open}
        initial={passwordDialog.item}
        onClose={() => setPasswordDialog({ open: false, item: null })}
        onSave={(data) => {
          upsertPasswordDict(data);
          reload();
        }}
      />
      <PortListDialog
        open={portDialog.open}
        initial={portDialog.item}
        onClose={() => setPortDialog({ open: false, item: null })}
        onSave={(data) => {
          upsertPortList(data);
          reload();
        }}
      />
      <HardeningToolDialog
        open={hardeningDialog.open}
        initial={hardeningDialog.item}
        onClose={() => setHardeningDialog({ open: false, item: null })}
        onSave={(data) => {
          upsertHardeningTool(data);
          reload();
        }}
      />
    </section>
  );
}
