import { useEffect, useRef, useState } from "react";
import { LOGIN_PROTOCOLS, defaultPortForProtocol } from "@/constants/auth";
import type { AuthCredential, LoginProtocol } from "@/types";

interface CredentialDialogProps {
  open: boolean;
  initial?: AuthCredential | null;
  onClose: () => void;
  onSave: (data: Omit<AuthCredential, "id" | "updatedAt"> & { id?: string }) => void;
}

const EMPTY = {
  ip: "",
  protocol: "SSH" as LoginProtocol,
  port: 22,
  username: "",
  password: "",
  remark: "",
};

export function CredentialDialog({ open, initial, onClose, onSave }: CredentialDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      if (initial) {
        setForm({
          ip: initial.ip,
          protocol: initial.protocol,
          port: initial.port,
          username: initial.username,
          password: initial.password || "",
          remark: initial.remark || "",
        });
      } else {
        setForm(EMPTY);
      }
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial]);

  const setProtocol = (protocol: LoginProtocol) => {
    setForm((prev) => ({ ...prev, protocol, port: defaultPortForProtocol(protocol) }));
  };

  const handleSubmit = () => {
    if (!form.ip.trim() || !form.username.trim()) {
      alert("请填写 IP 和用户名。");
      return;
    }
    onSave({ ...form, id: initial?.id, port: Number(form.port) || defaultPortForProtocol(form.protocol) });
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑主机凭据" : "添加主机"}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label>
          <span className="required">IP 地址</span>
          <input
            type="text"
            placeholder="192.168.1.10"
            value={form.ip}
            onChange={(e) => setForm((prev) => ({ ...prev, ip: e.target.value }))}
          />
        </label>
        <label>
          <span>登录协议</span>
          <select value={form.protocol} onChange={(e) => setProtocol(e.target.value as LoginProtocol)}>
            {LOGIN_PROTOCOLS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>登录端口</span>
          <input
            type="number"
            min={1}
            max={65535}
            value={form.port}
            onChange={(e) => setForm((prev) => ({ ...prev, port: Number(e.target.value) }))}
          />
        </label>
        <label>
          <span className="required">用户名</span>
          <input
            type="text"
            value={form.username}
            onChange={(e) => setForm((prev) => ({ ...prev, username: e.target.value }))}
          />
        </label>
        <label>
          <span>密码</span>
          <input
            type="password"
            autoComplete="off"
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
          />
        </label>
        <label>
          <span>备注</span>
          <input
            type="text"
            value={form.remark}
            onChange={(e) => setForm((prev) => ({ ...prev, remark: e.target.value }))}
          />
        </label>
        <div className="dialog-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSubmit}>
            保存
          </button>
        </div>
      </div>
    </dialog>
  );
}
