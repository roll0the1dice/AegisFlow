import { InlineIcon, UI_ICONS } from "@/constants/icons";
import { statusLabel } from "@/lib/format";
import type { ScanStatus } from "@/types";

export function StatusBadge({ status }: { status: ScanStatus | string }) {
  const icon =
    status === "succeeded"
      ? UI_ICONS.check
      : status === "failed"
        ? UI_ICONS.alert
        : status === "running"
          ? UI_ICONS.signal
          : "";

  return (
    <span className={`status-badge ${status}`}>
      <InlineIcon html={icon} />
      {statusLabel(status)}
    </span>
  );
}
