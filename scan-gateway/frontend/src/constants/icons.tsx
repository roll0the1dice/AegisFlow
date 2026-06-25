import type { ReactNode } from "react";

const TASK_ICONS: Record<string, string> = {
  shield:
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><path d="M32 8L10 18v16c0 14 9 26 22 30 13-4 22-16 22-30V18L32 8z"/><path d="M24 32l6 6 12-14"/></svg>',
  network:
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><rect x="8" y="12" width="48" height="32" rx="2"/><path d="M20 44v8M44 44v8M32 44v8"/><circle cx="32" cy="28" r="6"/></svg>',
  globe:
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><circle cx="32" cy="32" r="22"/><path d="M10 32h44M32 10c6 8 6 36 0 44M32 10c-6 8-6 36 0 44"/></svg>',
  alert:
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><path d="M32 10L8 54h48L32 10z"/><path d="M32 26v16M32 46v4"/></svg>',
  default:
    '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor"><rect x="14" y="14" width="36" height="36" rx="4"/><path d="M22 32h20M32 22v20"/></svg>',
};

export const UI_ICONS = {
  radar:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2"/><path d="M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/></svg>',
  check:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M20 6L9 17l-5-5"/></svg>',
  layers:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>',
  shield:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 2l8 4v6c0 5-3.5 9.5-8 10-4.5-.5-8-5-8-10V6l8-4z"/></svg>',
  clock:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>',
  folder:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"/></svg>',
  server:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="6" rx="1"/><rect x="3" y="14" width="18" height="6" rx="1"/><path d="M7 7h.01M7 17h.01"/></svg>',
  signal:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M2 12c3-3 7-3 10 0s7 3 10 0"/><path d="M5 12c2-2 4-2 7 0s5 2 7 0"/><circle cx="12" cy="12" r="1" fill="currentColor"/></svg>',
  alert:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 9v4M12 17h.01"/><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/></svg>',
  terminal:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 17h16M8 12l-3 3 3 3M13 18h3"/></svg>',
  doc:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8l-6-6z"/><path d="M14 2v6h6M9 13h6M9 17h6"/></svg>',
  download:
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v12M7 10l5 5 5-5M5 21h14"/></svg>',
} as const;

export function TaskIcon({ name }: { name?: string }): ReactNode {
  const html = TASK_ICONS[name || "default"] || TASK_ICONS.default;
  return <span className="task-card-icon" dangerouslySetInnerHTML={{ __html: html }} />;
}

export function InlineIcon({ html, className }: { html: string; className?: string }): ReactNode {
  return <span className={className} dangerouslySetInnerHTML={{ __html: html }} />;
}

export function taskCardIconHtml(name?: string): string {
  return TASK_ICONS[name || "default"] || TASK_ICONS.default;
}
