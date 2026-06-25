import { useEffect, useRef, useState } from "react";
import { fetchScanLogs } from "@/lib/api";

interface LogDialogProps {
  open: boolean;
  scanId: string | null;
  isRunning: boolean;
  onClose: () => void;
}

export function LogDialog({ open, scanId, isRunning, onClose }: LogDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const preRef = useRef<HTMLPreElement>(null);
  const [logs, setLogs] = useState("");
  const [status, setStatus] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    if (!open || !scanId) return;

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    const refresh = async () => {
      try {
        const { logs: text } = await fetchScanLogs(scanId);
        if (cancelled) return;
        setLogs(text || "（暂无日志）");
        setStatus(isRunning ? "实时刷新中…" : "扫描已结束");
        if (preRef.current) preRef.current.scrollTop = preRef.current.scrollHeight;
      } catch (err) {
        if (!cancelled) setStatus(err instanceof Error ? err.message : "加载失败");
      }
    };

    refresh();
    if (isRunning) timer = setInterval(refresh, 2500);

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [open, scanId, isRunning]);

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <div>
          <h3>扫描日志</h3>
          <p className="hint">{status}</p>
        </div>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <pre ref={preRef}>{logs}</pre>
    </dialog>
  );
}
