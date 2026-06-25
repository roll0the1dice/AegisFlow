import { useEffect, useRef, useState } from "react";
import { REPORT_SECTION_OPTIONS, REPORT_TEMPLATE_CATEGORIES } from "@/constants/policy-items";
import type { ReportFormat, ReportTemplateItem } from "@/types";

interface ReportTemplateDialogProps {
  open: boolean;
  initial?: ReportTemplateItem | null;
  onClose: () => void;
  onSave: (data: Omit<ReportTemplateItem, "id" | "updatedAt" | "builtin"> & { id?: string; builtin?: boolean }) => void;
}

const FORMAT_OPTIONS: { value: ReportFormat; label: string }[] = [
  { value: "html", label: "HTML" },
  { value: "pdf", label: "PDF" },
  { value: "word", label: "Word" },
  { value: "excel", label: "Excel" },
];

export function ReportTemplateDialog({ open, initial, onClose, onSave }: ReportTemplateDialogProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const categories = REPORT_TEMPLATE_CATEGORIES.filter((c) => c !== "全部");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<string>(categories[0]);
  const [format, setFormat] = useState<ReportFormat>("html");
  const [sections, setSections] = useState<string[]>(["综述摘要"]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      setName(initial?.name || "");
      setDescription(initial?.description || "");
      setCategory(initial?.category || categories[0]);
      setFormat(initial?.format || "html");
      setSections(initial?.sections?.length ? [...initial.sections] : ["综述摘要"]);
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open, initial, categories]);

  const toggleSection = (section: string) => {
    setSections((prev) => (prev.includes(section) ? prev.filter((s) => s !== section) : [...prev, section]));
  };

  const handleSubmit = () => {
    if (!name.trim()) {
      alert("请填写模板名称。");
      return;
    }
    if (!sections.length) {
      alert("请至少选择一个报告章节。");
      return;
    }
    onSave({
      id: initial?.id,
      category,
      name: name.trim(),
      description: description.trim(),
      format,
      sections,
      builtin: initial?.builtin,
    });
    onClose();
  };

  return (
    <dialog ref={dialogRef} className="rsas-dialog rsas-dialog-wide" onClose={onClose}>
      <div className="dialog-head">
        <h3>{initial ? "编辑报表模板" : "新建报表模板"}</h3>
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
          <span>输出格式</span>
          <select value={format} onChange={(e) => setFormat(e.target.value as ReportFormat)}>
            {FORMAT_OPTIONS.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="required">包含章节</span>
          <div className="tpl-section-checks">
            {REPORT_SECTION_OPTIONS.map((section) => (
              <label key={section} className="checkbox-label">
                <input type="checkbox" checked={sections.includes(section)} onChange={() => toggleSection(section)} />
                {section}
              </label>
            ))}
          </div>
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
