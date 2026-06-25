import { useCallback, useEffect, useMemo, useState } from "react";
import { ApiError, fetchReports, fetchScans } from "@/lib/api";
import { canViewReport, formatTime, taskName } from "@/lib/format";
import { buildReportListItems, filterReportList, hideReportIds } from "@/lib/reports";
import { downloadReportFile } from "@/components/dialogs/ReportDialog";
import { Pager } from "@/components/common/Pager";
import type { ReportListItem, Scan } from "@/types";

interface ReportsViewProps {
  active: boolean;
  requiresAuth: boolean;
  onAuthRequired: () => void;
  onOpenReport: (scanId: string) => void;
}

type WizardStep = 1 | 2 | 3;

const STEPS = [
  { id: 1 as WizardStep, label: "选择任务" },
  { id: 2 as WizardStep, label: "格式与内容" },
  { id: 3 as WizardStep, label: "确认输出" },
];

export function ReportsView({ active, requiresAuth, onAuthRequired, onOpenReport }: ReportsViewProps) {
  const [tab, setTab] = useState<"generate" | "records">("generate");
  const [step, setStep] = useState<WizardStep>(1);
  const [exportable, setExportable] = useState<Scan[]>([]);
  const [selectedTasks, setSelectedTasks] = useState<Set<string>>(new Set());
  const [recentLimit, setRecentLimit] = useState(50);
  const [reportTitle, setReportTitle] = useState("AegisFlow 安全评估报告");
  const [includeSummary, setIncludeSummary] = useState(true);
  const [includeHosts, setIncludeHosts] = useState(true);
  const [singleName, setSingleName] = useState(true);
  const [exporting, setExporting] = useState(false);
  const [loadError, setLoadError] = useState("");

  const [listAll, setListAll] = useState<ReportListItem[]>([]);
  const [listPage, setListPage] = useState(1);
  const [listPageSize, setListPageSize] = useState(25);
  const [listQuery, setListQuery] = useState("");
  const [listSelected, setListSelected] = useState<Set<string>>(new Set());

  const refreshList = useCallback(async () => {
    const [runs, scanList] = await Promise.all([fetchReports(), fetchScans()]);
    setListAll(buildReportListItems(runs, scanList));
  }, []);

  const loadReports = useCallback(async () => {
    try {
      const scanList = await fetchScans();
      const items = scanList
        .filter((s) => canViewReport(s.status))
        .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime())
        .slice(0, recentLimit);
      setExportable(items);
      if (items.length && selectedTasks.size === 0) {
        setSelectedTasks(new Set([String(items[0].id)]));
      }
      await refreshList();
      setLoadError("");
    } catch (err) {
      if (requiresAuth && err instanceof ApiError && err.status === 401) {
        onAuthRequired();
        return;
      }
      setLoadError(err instanceof Error ? err.message : "加载失败");
    }
  }, [recentLimit, selectedTasks.size, refreshList, requiresAuth, onAuthRequired]);

  useEffect(() => {
    if (active) loadReports();
  }, [active, loadReports]);

  useEffect(() => {
    if (active && tab === "records") refreshList();
  }, [active, tab, refreshList]);

  const selectedScanList = useMemo(
    () => exportable.filter((scan) => selectedTasks.has(String(scan.id))),
    [exportable, selectedTasks],
  );

  const toggleTask = (id: string, checked: boolean) => {
    setSelectedTasks((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const canNext = step === 1 ? selectedTasks.size > 0 : step === 2 ? reportTitle.trim().length > 0 : true;

  const handleExport = async () => {
    const selected = [...selectedTasks];
    if (!selected.length) {
      alert("请至少选择一个任务。");
      return;
    }
    setExporting(true);
    try {
      const useTaskIdInName = singleName || selected.length > 1;
      for (const scanId of selected) {
        await downloadReportFile(scanId, reportTitle.trim() || "AegisFlow-安全评估报告", useTaskIdInName);
        if (selected.length > 1) await new Promise((r) => setTimeout(r, 300));
      }
      await refreshList();
      setTab("records");
      setStep(1);
    } catch (err) {
      alert(err instanceof Error ? err.message : "导出失败");
    } finally {
      setExporting(false);
    }
  };

  const filteredList = filterReportList(listAll, listQuery);
  const listTotal = filteredList.length;
  const listTotalPages = Math.max(1, Math.ceil(listTotal / listPageSize));
  const listCurrentPage = Math.min(Math.max(listPage, 1), listTotalPages);
  const listStart = (listCurrentPage - 1) * listPageSize;
  const listPageItems = filteredList.slice(listStart, listStart + listPageSize);

  const deleteSelected = () => {
    const ids = [...listSelected];
    if (!ids.length) {
      alert("请先选择要删除的报表。");
      return;
    }
    if (!confirm(`从列表中移除 ${ids.length} 条报表记录？（不删除服务器扫描数据）`)) return;
    hideReportIds(ids);
    refreshList();
    setListSelected(new Set());
  };

  return (
    <section id="view-reports" className={`view${active ? " active" : ""}`}>
      <div className="report-page-shell">
        <div className="report-tabs">
          <button
            type="button"
            className={`report-tab${tab === "generate" ? " active" : ""}`}
            onClick={() => setTab("generate")}
          >
            生成报告
          </button>
          <button
            type="button"
            className={`report-tab${tab === "records" ? " active" : ""}`}
            onClick={() => setTab("records")}
          >
            报告记录
          </button>
        </div>

        {tab === "generate" ? (
          <div className="report-wizard">
            <div className="report-wizard-steps">
              {STEPS.map((item, index) => (
                <div key={item.id} className={`report-wizard-step${step >= item.id ? " done" : ""}${step === item.id ? " active" : ""}`}>
                  <span className="report-wizard-step-num">{item.id}</span>
                  <span className="report-wizard-step-label">{item.label}</span>
                  {index < STEPS.length - 1 ? <span className="report-wizard-step-line" /> : null}
                </div>
              ))}
            </div>

            <div className="report-wizard-body">
              {step === 1 ? (
                <div className="report-wizard-panel">
                  <div className="report-wizard-panel-head">
                    <h3>输出范围</h3>
                    <div className="report-wizard-panel-tools">
                      <span className="report-recent-wrap">
                        最近
                        <select
                          className="select-small"
                          value={recentLimit}
                          onChange={(e) => setRecentLimit(Number(e.target.value))}
                        >
                          <option value={50}>50</option>
                          <option value={100}>100</option>
                        </select>
                        条任务
                      </span>
                      <button type="button" className="link-text" onClick={() => setSelectedTasks(new Set(exportable.map((s) => String(s.id))))}>
                        全选
                      </button>
                      <button type="button" className="link-text" onClick={() => setSelectedTasks(new Set())}>
                        清空
                      </button>
                    </div>
                  </div>
                  {loadError ? <p className="export-empty">{loadError}</p> : null}
                  {!loadError && !exportable.length ? (
                    <p className="export-empty">暂无可导出的已完成任务。</p>
                  ) : (
                    <div className="report-task-grid">
                      {exportable.map((scan) => {
                        const id = String(scan.id);
                        const checked = selectedTasks.has(id);
                        return (
                          <label key={id} className={`report-task-card${checked ? " selected" : ""}`}>
                            <input type="checkbox" checked={checked} onChange={(e) => toggleTask(id, e.target.checked)} />
                            <div className="report-task-card-body">
                              <div className="report-task-card-title">{taskName(scan)}</div>
                              <div className="report-task-card-meta">
                                <span>#{id.slice(0, 8)}</span>
                                <span>{formatTime(scan.finished_at || scan.created_at)}</span>
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  )}
                  <p className="report-wizard-hint">已选择 {selectedTasks.size} 个扫描任务</p>
                </div>
              ) : null}

              {step === 2 ? (
                <div className="report-wizard-panel">
                  <h3>格式与内容</h3>
                  <div className="report-wizard-form">
                    <div className="report-wizard-field">
                      <label>报表格式</label>
                      <div className="file-format-group">
                        <label className="format-badge">
                          <input type="checkbox" defaultChecked readOnly /> <span className="icon-dot dot-html" /> HTML
                        </label>
                        <label className="format-badge format-disabled" title="即将支持">
                          <input type="checkbox" disabled /> <span className="icon-dot dot-pdf" /> PDF
                        </label>
                        <label className="format-badge format-disabled" title="即将支持">
                          <input type="checkbox" disabled /> <span className="icon-dot dot-word" /> Word
                        </label>
                      </div>
                    </div>
                    <div className="report-wizard-field">
                      <label>报表内容</label>
                      <div className="flex-row">
                        <label className="checkbox-label">
                          <input type="checkbox" checked={includeSummary} onChange={(e) => setIncludeSummary(e.target.checked)} />
                          综述报表
                        </label>
                        <label className="checkbox-label">
                          <input type="checkbox" checked={includeHosts} onChange={(e) => setIncludeHosts(e.target.checked)} />
                          主机报表
                        </label>
                      </div>
                    </div>
                    <div className="report-wizard-field">
                      <label className="required">报表标题</label>
                      <input
                        type="text"
                        className="input-long"
                        value={reportTitle}
                        onChange={(e) => setReportTitle(e.target.value)}
                      />
                    </div>
                    <div className="report-wizard-field">
                      <label>命名规则</label>
                      <label className="checkbox-label">
                        <input type="checkbox" checked={singleName} onChange={(e) => setSingleName(e.target.checked)} />
                        文件名包含任务编号
                      </label>
                    </div>
                  </div>
                </div>
              ) : null}

              {step === 3 ? (
                <div className="report-wizard-panel">
                  <h3>确认输出</h3>
                  <div className="report-summary-card">
                    <div className="report-summary-row">
                      <span>任务数量</span>
                      <strong>{selectedTasks.size}</strong>
                    </div>
                    <div className="report-summary-row">
                      <span>输出格式</span>
                      <strong>HTML</strong>
                    </div>
                    <div className="report-summary-row">
                      <span>报表内容</span>
                      <strong>
                        {[includeSummary && "综述", includeHosts && "主机"].filter(Boolean).join(" + ") || "—"}
                      </strong>
                    </div>
                    <div className="report-summary-row">
                      <span>报表标题</span>
                      <strong>{reportTitle.trim() || "—"}</strong>
                    </div>
                    <ul className="report-summary-tasks">
                      {selectedScanList.map((scan) => (
                        <li key={scan.id}>{taskName(scan)}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}
            </div>

            <div className="report-wizard-footer">
              <button type="button" className="export-btn-ghost" disabled={step === 1} onClick={() => setStep((s) => (s - 1) as WizardStep)}>
                上一步
              </button>
              {step < 3 ? (
                <button
                  type="button"
                  className="export-btn-primary"
                  disabled={!canNext}
                  onClick={() => setStep((s) => (s + 1) as WizardStep)}
                >
                  下一步
                </button>
              ) : (
                <button type="button" className="export-btn-primary" disabled={exporting || !selectedTasks.size} onClick={handleExport}>
                  {exporting ? "正在输出…" : "开始输出"}
                </button>
              )}
              <button type="button" className="export-btn-ghost" onClick={loadReports}>
                刷新任务
              </button>
            </div>
          </div>
        ) : null}

        {tab === "records" ? (
          <div className="report-records">
            <div className="report-list-toolbar">
              <input
                type="search"
                className="report-records-search"
                placeholder="搜索报表名称 / 任务编号"
                value={listQuery}
                onChange={(e) => {
                  setListQuery(e.target.value);
                  setListPage(1);
                }}
              />
              <div className="list-pagination">
                <select
                  className="select-small"
                  value={listPageSize}
                  onChange={(e) => {
                    setListPageSize(Number(e.target.value));
                    setListPage(1);
                  }}
                >
                  <option value={25}>25</option>
                  <option value={50}>50</option>
                  <option value={100}>100</option>
                </select>
                <span className="list-total">共 {listTotal} 条</span>
                <Pager total={listTotal} pageSize={listPageSize} page={listCurrentPage} onPageChange={setListPage} />
              </div>
              <div className="list-tool-actions">
                <button type="button" className="list-tool-btn list-tool-danger" onClick={deleteSelected}>
                  删除
                </button>
              </div>
            </div>
            <div className="report-list-table-wrap">
              <table className="report-list-table report-records-table">
                <thead>
                  <tr>
                    <th className="col-check">
                      <input
                        type="checkbox"
                        checked={listPageItems.length > 0 && listPageItems.every((i) => listSelected.has(i.scanId))}
                        onChange={(e) => {
                          setListSelected(
                            e.target.checked ? new Set(listPageItems.map((i) => i.scanId)) : new Set(),
                          );
                        }}
                      />
                    </th>
                    <th>报表名称</th>
                    <th>类型</th>
                    <th>格式</th>
                    <th>生成时间</th>
                    <th>状态</th>
                    <th>操作</th>
                  </tr>
                </thead>
                <tbody>
                  {!listTotal ? (
                    <tr>
                      <td colSpan={7} className="report-list-empty">
                        暂无报告记录，请先在「生成报告」中输出
                      </td>
                    </tr>
                  ) : (
                    listPageItems.map((item) => (
                      <tr key={item.scanId} className={listSelected.has(item.scanId) ? "row-selected" : undefined}>
                        <td className="col-check">
                          <input
                            type="checkbox"
                            checked={listSelected.has(item.scanId)}
                            onChange={(e) => {
                              setListSelected((prev) => {
                                const next = new Set(prev);
                                if (e.target.checked) next.add(item.scanId);
                                else next.delete(item.scanId);
                                return next;
                              });
                            }}
                          />
                        </td>
                        <td className="col-name">{item.name}</td>
                        <td>{item.type}</td>
                        <td>
                          <span className="format-tag">{item.format}</span>
                        </td>
                        <td>{formatTime(item.time)}</td>
                        <td>
                          <span className={`report-status report-status-${item.status}`}>
                            {item.status === "succeeded" ? "已就绪" : item.status === "failed" ? "失败" : item.status}
                          </span>
                        </td>
                        <td className="report-records-actions">
                          <button type="button" className="link-text" onClick={() => onOpenReport(item.scanId)}>
                            预览
                          </button>
                          <button
                            type="button"
                            className="link-text"
                            onClick={() => downloadReportFile(item.scanId, reportTitle, true)}
                          >
                            下载
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        ) : null}
      </div>
    </section>
  );
}
