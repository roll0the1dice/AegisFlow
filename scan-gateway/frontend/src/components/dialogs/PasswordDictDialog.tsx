import { useEffect, useRef, useState } from "react";
import { countPasswordEntries, PASSWORD_DICT_TYPE_OPTIONS } from "@/constants/policy-items";
import type { PasswordDictionary } from "@/types";

interface PasswordDictDialogProps {
  open: boolean;
  initial?: PasswordDictionary | null;
  onClose: () => void;
  onSave: (data: Omit<PasswordDictionary, "id" | "updatedAt" | "wordCount" | "builtin"> & { id?: string; builtin?: boolean }) => void;
}

export function PasswordDictDialog({ open, initial, onClose, onSave }: PasswordDictDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = [...PASSWORD_DICT_TYPE_OPTIONS];
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(categories[0]);
  const [entries, setEntries] = useState("");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setCategory(initial?.category || categories[0]);
      setEntries(initial?.entries || "");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial, categories]);

  const handleSubmit = () => {
    if (!name.trim()) {
      alert("请填写字典名称。");
      return;
    }
    if (!entries.trim()) {
      alert("请填写密码条目（每行一条）。");
      return;
    }
    onSave({
      id: initial?.id,
      category,
      name: name.trim(),
      description: description.trim(),
      entries,
      builtin: initial?.builtin,
    });
    onClose();
  };

  const wordCount = countPasswordEntries(entries);

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑密码字典" : "新建密码字典"}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label>
          <span className="required">字典名称</span>
          <input type="text" value={name} onChange={(e) => setName(e.target.value)} />
        </label>
        <label>
          <span>类别</span>
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            {categories.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span>描述</span>
          <input type="text" value={description} onChange={(e) => setDescription(e.target.value)} />
        </label>
        <label>
          <span className="required">密码条目（每行一条）</span>
          <textarea
            rows={8}
            value={entries}
            onChange={(e) => setEntries(e.target.value)}
            placeholder="123456&#10;password&#10;admin:admin123"
            style={{ padding: "8px 10px", border: "1px solid var(--card-border)", borderRadius: 6, font: "inherit", fontFamily: "monospace" }}
          />
          <span className="field-hint">当前 {wordCount} 条</span>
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
