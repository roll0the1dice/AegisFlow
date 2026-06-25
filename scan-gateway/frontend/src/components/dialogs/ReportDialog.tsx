import { useEffect, useRef, useState } from "react";
import { ApiError, fetchReportHtml } from "@/lib/api";

interface ReportDialogProps {
  open: boolean;
  scanId: string | null;
  requiresAuth: boolean;
  onClose: () => void;
  onAuthRequired: () => void;
}

export function ReportDialog({ open, scanId, requiresAuth, onClose, onAuthRequired }: ReportDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState("");
  const [html, setHtml] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || !scanId) return;
    setStatus("正在加载报告…");
    setHtml("");
    fetchReportHtml(scanId)
      .then((content) => {
        setHtml(content);
        setStatus(`任务 #${scanId}`);
      })
      .catch((err) => {
        if (requiresAuth && err instanceof ApiError && err.status === 401) {
          onAuthRequired();
        }
        alert(err instanceof Error ? err.message : "加载失败");
        onClose();
      });
  }, [open, scanId, requiresAuth, onAuthRequired, onClose]);

  useEffect(() => {
    if (frameRef.current) frameRef.current.srcdoc = html;
  }, [html]);

  const openInNewTab = () => {
    if (!html) return;
    const blob = new Blob([html], { type: "text/html;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const tab = window.open(url, "_blank", "noopener");
    if (!tab) {
      alert("无法打开新标签，请允许弹出窗口。");
      URL.revokeObjectURL(url);
      return;
    }
    tab.addEventListener("load", () => URL.revokeObjectURL(url), { once: true });
  };

  const download = async () => {
    if (!scanId) return;
    try {
      const content = await fetchReportHtml(scanId, { download: true });
      const blob = new Blob([content], { type: "text/html;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `aegisflow-report-${scanId}.html`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err instanceof Error ? err.message : "导出失败");
    }
  };

  const printReport = () => {
    const frameWindow = frameRef.current?.contentWindow;
    if (!frameWindow) {
      alert("报告尚未加载完成。");
      return;
    }
    frameWindow.focus();
    frameWindow.print();
  };

  return (
    <dialog
      ref={dialogRef}
      className="rsas-dialog rsas-dialog-full"
      onClose={() => {
        setHtml("");
        setStatus("");
      }}
    >
      <div className="dialog-head">
        <div>
          <h3>扫描报告</h3>
          <p className="hint">{status}</p>
        </div>
        <div className="dialog-actions">
          <button type="button" className="btn btn-outline btn-sm" onClick={openInNewTab}>
            新标签打开
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={download}>
            导出 HTML
          </button>
          <button type="button" className="btn btn-outline btn-sm" onClick={printReport}>
            打印 / PDF
          </button>
          <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
            ×
          </button>
        </div>
      </div>
      <p className="report-print-hint">提示：使用浏览器打印（Ctrl+P）可导出 PDF</p>
      <iframe ref={frameRef} className="report-frame" title="扫描报告" />
    </dialog>
  );
}

export async function downloadReportFile(
  scanId: string,
  titlePrefix: string,
  useTaskIdInName: boolean,
): Promise<void> {
  const html = await fetchReportHtml(scanId, { download: true });
  const blob = new Blob([html], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  const safeTitle = (titlePrefix || "AegisFlow-report").replace(/[^\w\u4e00-\u9fa5.-]+/g, "_");
  link.download = useTaskIdInName ? `${safeTitle}-${scanId}.html` : `${safeTitle}.html`;
  link.click();
  URL.revokeObjectURL(url);
}
