import { useEffect, useRef, useState } from "react";
import { clearApiKey, getApiKey, setApiKey } from "@/lib/api";

interface AuthDialogProps {
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}

export function AuthDialog({ open, onClose, onSaved }: AuthDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [value, setValue] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setValue(getApiKey());
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  const handleSave = () => {
    const key = value.trim();
    if (!key) return;
    setApiKey(key);
    onClose();
    onSaved();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog" onClose={onClose}>
      <div className="dialog-head">
        <h3>API 鉴权</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body">
        <p className="hint">
          请输入 <code>.env</code> 中的 <code>AEGIS_SCAN_API_KEY</code>
        </p>
        <input
          type="password"
          placeholder="AEGIS_SCAN_API_KEY"
          autoComplete="off"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button type="button" className="btn btn-primary" onClick={handleSave}>
          保存并继续
        </button>
      </div>
    </dialog>
  );
}

export function useLogout(requiresAuth: boolean, onRequireAuth: () => void) {
  return () => {
    clearApiKey();
    if (requiresAuth) onRequireAuth();
  };
}
