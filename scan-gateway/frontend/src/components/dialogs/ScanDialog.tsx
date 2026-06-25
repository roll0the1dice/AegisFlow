import { useEffect, useRef, useState } from "react";
import { ApiError, createScan } from "@/lib/api";
import { SCAN_DIALOG_TITLES } from "@/constants/tasks";

interface ScanDialogProps {
  open: boolean;
  taskId: string;
  defaultProduct: string;
  requiresAuth: boolean;
  onClose: () => void;
  onAuthRequired: () => void;
  onScanStarted: () => void;
}

export function ScanDialog({
  open,
  taskId,
  defaultProduct,
  requiresAuth,
  onClose,
  onAuthRequired,
  onScanStarted,
}: ScanDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [targets, setTargets] = useState("");
  const [productName, setProductName] = useState(defaultProduct);
  const [message, setMessage] = useState<{ text: string; ok: boolean } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setProductName(defaultProduct);
      setMessage(null);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, defaultProduct]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const lines = targets.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    setSubmitting(true);
    setMessage({ text: "正在启动扫描容器…", ok: true });
    try {
      const scan = await createScan(lines, productName.trim() || undefined);
      setMessage({ text: `扫描已启动（任务 #${scan.id}）`, ok: true });
      setTargets("");
      setTimeout(() => {
        onClose();
        onScanStarted();
      }, 800);
    } catch (err) {
      if (requiresAuth && err instanceof ApiError && err.status === 401) {
        onAuthRequired();
      }
      setMessage({ text: err instanceof Error ? err.message : "启动失败", ok: false });
    } finally {
      setSubmitting(false);
    }
  };

  const title = `${SCAN_DIALOG_TITLES[taskId] || "扫描任务"} · 立即扫描`;

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{title}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body">
        <p className="hint">每行一个目标：IP、CIDR 或域名。仅扫描已获书面授权的资产。</p>
        <form onSubmit={handleSubmit}>
          <label htmlFor="targets">扫描目标</label>
          <textarea
            id="targets"
            rows={5}
            placeholder={"192.168.3.2\n10.0.0.0/24\nscanme.nmap.org"}
            required
            value={targets}
            onChange={(e) => setTargets(e.target.value)}
          />
          <label htmlFor="product-name-input">产品归类（报告）</label>
          <input
            id="product-name-input"
            type="text"
            placeholder="AegisFlow-Default-Product"
            value={productName}
            onChange={(e) => setProductName(e.target.value)}
          />
          {message ? <p className={`message ${message.ok ? "ok" : "err"}`}>{message.text}</p> : null}
          <div className="dialog-actions">
            <button type="button" className="btn btn-outline" onClick={onClose}>
              取消
            </button>
            <button type="submit" className="btn btn-primary" disabled={submitting}>
              立即扫描
            </button>
          </div>
        </form>
      </div>
    </dialog>
  );
}
