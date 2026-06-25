import { useEffect, useRef, useState } from "react";
import { HARDENING_TOOL_CATEGORIES } from "@/constants/policy-items";
import type { HardeningTool } from "@/types";

interface HardeningToolDialogProps {
  open: boolean;
  initial?: HardeningTool | null;
  onClose: () => void;
  onSave: (data: Omit<HardeningTool, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean }) => void;
}

export function HardeningToolDialog({ open, initial, onClose, onSave }: HardeningToolDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = HARDENING_TOOL_CATEGORIES.filter((c) => c !== "全部");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(categories[0]);
  const [platform, setPlatform] = useState("");
  const [version, setVersion] = useState("1.0.0");
  const [fileSize, setFileSize] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setCategory(initial?.category || categories[0]);
      setPlatform(initial?.platform || "");
      setVersion(initial?.version || "1.0.0");
      setFileSize(initial?.fileSize || "");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial, categories]);

  const handleSubmit = () => {
    if (!name.trim()) {
      alert("请填写工具名称。");
      return;
    }
    if (!platform.trim()) {
      alert("请填写适用平台。");
      return;
    }
    onSave({
      id: initial?.id,
      category,
      name: name.trim(),
      description: description.trim(),
      platform: platform.trim(),
      version: version.trim() || "1.0.0",
      fileSize: fileSize.trim() || undefined,
      builtin: initial?.builtin,
    });
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑加固工具" : "新增加固工具"}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label>
          <span className="required">工具名称</span>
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
          <span className="required">适用平台</span>
          <input type="text" value={platform} onChange={(e) => setPlatform(e.target.value)} placeholder="Linux / Windows / 跨平台" />
        </label>
        <label>
          <span>版本号</span>
          <input type="text" value={version} onChange={(e) => setVersion(e.target.value)} />
        </label>
        <label>
          <span>文件大小</span>
          <input type="text" value={fileSize} onChange={(e) => setFileSize(e.target.value)} placeholder="如 128 KB" />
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
