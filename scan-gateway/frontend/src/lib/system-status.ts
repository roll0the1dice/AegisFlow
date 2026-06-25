import type { AppConfig, SystemServiceRow, SystemStatusMetrics } from "@/types";
import { loadSystemConfig } from "@/lib/system-config";

function formatUptime(ms: number): string {
  const days = Math.floor(ms / 86400000);
  const hours = Math.floor((ms % 86400000) / 3600000);
  const minutes = Math.floor((ms % 3600000) / 60000);
  if (days > 0) return `${days} 天 ${hours} 小时`;
  if (hours > 0) return `${hours} 小时 ${minutes} 分钟`;
  return `${minutes} 分钟`;
}

const BOOT_TIME = Date.now() - 1000 * 60 * 60 * 24 * 3 - 1000 * 60 * 42;

export function fetchSystemMetrics(_config: AppConfig | null): SystemStatusMetrics {
  const sys = loadSystemConfig();
  const jitter = () => Math.random() * 4 - 2;
  return {
    cpu: Math.max(1, Math.min(99, 5.95 + jitter())),
    memory: Math.max(10, Math.min(95, 74 + jitter())),
    disk: Math.max(5, Math.min(90, 23 + jitter())),
    uptime: formatUptime(Date.now() - BOOT_TIME),
    hostname: sys.system.hostname,
    version: "AegisFlow Lite 1.0",
    updatedAt: new Date().toLocaleString("zh-CN"),
  };
}

export function fetchSystemServices(): SystemServiceRow[] {
  return [
    { id: "scan-engine", name: "扫描引擎", status: "running", description: "漏洞扫描核心服务" },
    { id: "scan-gateway", name: "网关服务", status: "running", description: "Web 控制台与 API 网关" },
    { id: "report", name: "报告服务", status: "running", description: "报告生成与导出" },
    { id: "scheduler", name: "任务调度", status: "running", description: "扫描任务队列调度" },
    { id: "database", name: "数据存储", status: "warning", description: "任务与结果持久化（模拟）" },
  ];
}

export function metricLevel(value: number): "ok" | "warn" | "danger" {
  if (value >= 85) return "danger";
  if (value >= 70) return "warn";
  return "ok";
}
