import { useEffect, useRef, useState } from "react";
import { categoriesForKind } from "@/constants/templates";
import type { PolicyTemplate, TemplateKind } from "@/types";

interface TemplateDialogProps {
  open: boolean;
  kind: TemplateKind;
  initial?: PolicyTemplate | null;
  onClose: () => void;
  onSave: (data: Omit<PolicyTemplate, "id" | "updatedAt"> & { id?: string }) => void;
}

export function TemplateDialog({ open, kind, initial, onClose, onSave }: TemplateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = categoriesForKind(kind === "asset-library" ? "asset-tag" : kind).filter((c) => c !== "全部");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState(categories[0] || "常规分类");

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setCategory(initial?.category || categories[0] || "常规分类");
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial, categories]);

  const handleSubmit = () => {
    if (!name.trim()) {
      alert("请填写模板名称。");
      return;
    }
    onSave({
      id: initial?.id,
      kind: initial?.kind || kind,
      category,
      name: name.trim(),
      description: description.trim(),
      builtin: initial?.builtin,
    });
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑模板" : "新建模板"}</h3>
        <button type="button" className="btn-icon" aria-label="关闭" onClick={onClose}>
          ×
        </button>
      </div>
      <div className="dialog-body auth-cred-form">
        <label>
          <span className="required">模板名称</span>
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
          <span>描述</span>
          <textarea
            rows={4}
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
