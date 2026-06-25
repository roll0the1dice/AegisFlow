export const RISK_COLORS = {
  safe: "#52c41a",
  low: "#1677ff",
  medium: "#fa8c16",
  high: "#ff4d4f",
} as const;

export const SEVERITY_WEIGHT: Record<string, number> = {
  critical: 10,
  high: 8,
  medium: 6,
  low: 4,
  info: 2,
};

export const HOST_RISK_BUCKETS = [
  { key: "safe", label: "非常安全", severities: ["info"] },
  { key: "low", label: "比较安全", severities: ["low"] },
  { key: "medium", label: "比较危险", severities: ["medium"] },
  { key: "high", label: "非常危险", severities: ["high", "critical"] },
] as const;

export const ALERT_SEVERITY_ORDER = ["info", "low", "medium", "high", "critical"] as const;
