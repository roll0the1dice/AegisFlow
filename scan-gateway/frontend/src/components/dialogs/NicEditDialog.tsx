import { useEffect, useRef, useState } from "react";
import type { NetworkInterface } from "@/types";

interface NicEditDialogProps {
  open: boolean;
  initial?: NetworkInterface | null;
  onClose: () => void;
  onSave: (item: NetworkInterface) => void;
}

export function NicEditDialog({ open, initial, onClose, onSave }: NicEditDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(false);
  const [ipv4, setIpv4] = useState("");
  const [ipv4Mask, setIpv4Mask] = useState("");
  const [ipv4Gateway, setIpv4Gateway] = useState("");
  const [ipv6, setIpv6] = useState("/");
  const [ipv6Gateway, setIpv6Gateway] = useState("/");
  const [mode, setMode] = useState("auto");
  const [speed, setSpeed] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open && initial) {
      setActive(initial.active);
      setIpv4(initial.ipv4);
      setIpv4Mask(initial.ipv4Mask);
      setIpv4Gateway(initial.ipv4Gateway);
      setIpv6(initial.ipv6 || "/");
      setIpv6Gateway(initial.ipv6Gateway || "/");
      setMode(initial.mode || "auto");
      setSpeed(initial.speed || "");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial]);

  const handleSubmit = () => {
    if (!initial) return;
    onSave({
      ...initial,
      active,
      ipv4: ipv4.trim(),
      ipv4Mask: ipv4Mask.trim(),
      ipv4Gateway: ipv4Gateway.trim(),
      ipv6: ipv6.trim() || "/",
      ipv6Gateway: ipv6Gateway.trim() || "/",
      mode: mode.trim() || "auto",
      speed: speed.trim(),
    });
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>编辑网口 — {initial?.name}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label className="checkbox-label">
          <input type="checkbox" checked={active} onChange={(e) => setActive(e.target.checked)} />
          启用接口
        </label>
        <label>
          <span>IPv4 地址</span>
          <input type="text" value={ipv4} onChange={(e) => setIpv4(e.target.value)} placeholder="172.16.254.100" />
        </label>
        <label>
          <span>IPv4 子网掩码</span>
          <input type="text" value={ipv4Mask} onChange={(e) => setIpv4Mask(e.target.value)} placeholder="255.255.0.0" />
        </label>
        <label>
          <span>IPv4 网关</span>
          <input type="text" value={ipv4Gateway} onChange={(e) => setIpv4Gateway(e.target.value)} placeholder="172.16.0.1" />
        </label>
        <label>
          <span>IPv6 地址/前缀</span>
          <input type="text" value={ipv6} onChange={(e) => setIpv6(e.target.value)} placeholder="/" />
        </label>
        <label>
          <span>IPv6 网关</span>
          <input type="text" value={ipv6Gateway} onChange={(e) => setIpv6Gateway(e.target.value)} placeholder="/" />
        </label>
        <label>
          <span>网卡模式</span>
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            <option value="auto">auto</option>
            <option value="1000">1000</option>
            <option value="100">100</option>
            <option value="full">full</option>
          </select>
        </label>
        <label>
          <span>连接速率 (Mbps)</span>
          <input type="text" value={speed} onChange={(e) => setSpeed(e.target.value)} placeholder="1000" />
        </label>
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
