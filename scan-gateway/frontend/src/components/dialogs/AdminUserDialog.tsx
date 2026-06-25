import { useEffect, useRef, useState } from "react";
import { ADMIN_ROLE_OPTIONS } from "@/constants/system-users";
import type { AdminUser, AdminUserRole, AdminUserStatus } from "@/types";

interface AdminUserDialogProps {
  open: boolean;
  initial?: AdminUser | null;
  resetPassword?: boolean;
  onClose: () => void;
  onSave: (data: Omit<AdminUser, "id" | "updatedAt" | "builtin"> & { id?: string; password?: string }) => void;
}

export function AdminUserDialog({ open, initial, resetPassword, onClose, onSave }: AdminUserDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [account, setAccount] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [role, setRole] = useState<AdminUserRole>("系统管理员");
  const [status, setStatus] = useState<AdminUserStatus>("active");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setAccount(initial?.account || "");
      setDisplayName(initial?.displayName || "");
      setRole(initial?.role || "系统管理员");
      setStatus(initial?.status || "active");
      setPassword("");
      setConfirmPassword("");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial]);

  const handleSubmit = () => {
    if (!resetPassword) {
      if (!account.trim()) {
        alert("请填写管理员账号。");
        return;
      }
      if (!displayName.trim()) {
        alert("请填写管理员姓名。");
        return;
      }
    }
    if (!initial && !password.trim()) {
      alert("请设置初始密码。");
      return;
    }
    if (resetPassword || password) {
      if (password.length < 6) {
        alert("密码至少 6 位。");
        return;
      }
      if (password !== confirmPassword) {
        alert("两次输入的密码不一致。");
        return;
      }
    }
    onSave({
      id: initial?.id,
      account: account.trim(),
      displayName: displayName.trim(),
      role,
      status: initial?.account === "admin" ? "active" : status,
      password: password || undefined,
    });
    onClose();
  };

  const title = resetPassword ? "重置密码" : initial ? "编辑管理员" : "添加管理员";
  const accountLocked = Boolean(initial?.builtin && initial.account === "admin");

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{title}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        {!resetPassword ? (
          <>
            <label>
              <span className="required">管理员账号</span>
              <input
                type="text"
                value={account}
                disabled={accountLocked || Boolean(initial?.id && initial?.builtin)}
                onChange={(e) => setAccount(e.target.value)}
              />
            </label>
            <label>
              <span className="required">管理员姓名</span>
              <input type="text" value={displayName} onChange={(e) => setDisplayName(e.target.value)} />
            </label>
            <label>
              <span>角色</span>
              <select value={role} onChange={(e) => setRole(e.target.value as AdminUserRole)}>
                {ADMIN_ROLE_OPTIONS.map((item) => (
                  <option key={item} value={item}>
                    {item}
                  </option>
                ))}
              </select>
            </label>
            {!accountLocked ? (
              <label>
                <span>用户状态</span>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as AdminUserStatus)}
                  disabled={initial?.account === "admin"}
                >
                  <option value="active">启用</option>
                  <option value="disabled">禁用</option>
                </select>
              </label>
            ) : null}
          </>
        ) : (
          <p className="sys-muted">正在为「{initial?.account}」重置登录密码。</p>
        )}
        {!initial || resetPassword ? (
          <>
            <label>
              <span className="required">{resetPassword ? "新密码" : "初始密码"}</span>
              <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="new-password" />
            </label>
            <label>
              <span className="required">确认密码</span>
              <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} autoComplete="new-password" />
            </label>
          </>
        ) : null}
        <div className="dialog-actions">
          <button type="button" className="btn btn-outline" onClick={onClose}>
            取消
          </button>
          <button type="button" className="btn btn-primary" onClick={handleSubmit}>
            确定
          </button>
        </div>
      </div>
    </dialog>
  );
}
