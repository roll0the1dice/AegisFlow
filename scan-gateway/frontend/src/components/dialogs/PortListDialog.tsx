import { useEffect, useRef, useState } from "react";
import { countPorts, PORT_LIST_CATEGORIES } from "@/constants/policy-items";
import type { PortListProfile } from "@/types";

interface PortListDialogProps {
  open: boolean;
  initial?: PortListProfile | null;
  onClose: () => void;
  onSave: (data: Omit<PortListProfile, "id" | "updatedAt" | "portCount" | "builtin"> & { id?: string; builtin?: boolean }) => void;
}

export function PortListDialog({ open, initial, onClose, onSave }: PortListDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = PORT_LIST_CATEGORIES.filter((c) => c !== "全部");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(categories[0]);
  const [ports, setPorts] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setCategory(initial?.category || categories[0]);
      setPorts(initial?.ports || "");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial, categories]);

  const handleSubmit = () => {
    if (!name.trim()) {
      alert("请填写列表名称。");
      return;
    }
    if (!ports.trim()) {
      alert("请填写端口范围。");
      return;
    }
    if (!countPorts(ports.trim())) {
      alert("端口格式无效，请使用如 80,443 或 1-1024 的格式。");
      return;
    }
    onSave({
      id: initial?.id,
      category,
      name: name.trim(),
      description: description.trim(),
      ports: ports.trim(),
      builtin: initial?.builtin,
    });
    onClose();
  };

  const portCount = countPorts(ports);

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑端口列表" : "新建端口列表"}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label>
          <span className="required">列表名称</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>所属分类</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="required">端口范围</span>
          <input type="text" value={ports} onChange={(e) => setPorts(e.target.value)} placeholder="80,443,8080 或 1-1024" />
          <span className="field-hint">共 {portCount} 个端口，支持逗号分隔与区间（如 1-1024）</span>
        </label>
        <label>
          <span>描述</span>
          <textarea
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            style={{ padding: "8px 10px", border: "1px solid var(--card-border)", borderRadius: 6, font: "inherit" }}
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
