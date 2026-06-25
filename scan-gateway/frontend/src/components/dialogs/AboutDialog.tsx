import { useEffect, useRef } from "react";

interface AboutDialogProps {
  open: boolean;
  onClose: () => void;
}

export function AboutDialog({ open, onClose }: AboutDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog ref={dialogRef} className="rsas-dialog" onClose={onClose}>
      <div className="dialog-head">
        <h3>关于 AegisFlow</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body">
        <p>神盾流 · 全容器化安全评估平台</p>
        <p className="hint">Nmap 资产探测 + Nuclei 漏洞验证 · 中文结构化报告</p>
      </div>
    </dialog>
  );
}
