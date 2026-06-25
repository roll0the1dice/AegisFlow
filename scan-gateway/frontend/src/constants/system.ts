import type { NetworkInterface, RouteEntry, SystemConfigData, SystemSettings, TaskSettings } from "@/types";

export const DEFAULT_INTERFACES: Omit<NetworkInterface, "id">[] = [
  {
    name: "eth1",
    active: true,
    ipv4: "172.16.254.100",
    ipv4Mask: "255.255.0.0",
    ipv4Gateway: "172.16.0.1",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "1000",
  },
  {
    name: "eth2",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth3",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth4",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth5",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth6",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth7",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
  {
    name: "eth8",
    active: false,
    ipv4: "",
    ipv4Mask: "",
    ipv4Gateway: "",
    ipv6: "/",
    ipv6Gateway: "/",
    mode: "auto",
    speed: "",
  },
];

export const DEFAULT_ROUTES: Omit<RouteEntry, "id">[] = [
  { destination: "0.0.0.0/0", gateway: "172.16.0.1", interface: "eth1", metric: "100" },
  { destination: "172.16.0.0/16", gateway: "0.0.0.0", interface: "eth1", metric: "100" },
];

export const DEFAULT_SYSTEM_SETTINGS: SystemSettings = {
  hostname: "aegisflow-scanner",
  timezone: "Asia/Shanghai",
  ntpServer: "ntp.aliyun.com",
  language: "zh-CN",
  sessionTimeout: 30,
};

export const DEFAULT_TASK_SETTINGS: TaskSettings = {
  maxConcurrent: 5,
  defaultTimeout: 3600,
  autoRetry: false,
  retryCount: 1,
  resultRetentionDays: 90,
};

export function buildDefaultSystemConfig(): SystemConfigData {
  return {
    interfaces: DEFAULT_INTERFACES.map((item, index) => ({ ...item, id: `nic-${index + 1}` })),
    dns: {
      primary: "114.114.114.114",
      secondary: "202.96.68.128",
      domainList: "",
    },
    hosts: "127.0.0.1\tlocalhost\n::1\tlocalhost",
    routes: DEFAULT_ROUTES.map((item, index) => ({ ...item, id: `route-${index + 1}` })),
    system: { ...DEFAULT_SYSTEM_SETTINGS },
    task: { ...DEFAULT_TASK_SETTINGS },
  };
}

export const SYSTEM_SERVICES = [
  { id: "scan-engine", name: "扫描引擎", description: "漏洞扫描核心服务" },
  { id: "scan-gateway", name: "网关服务", description: "Web 控制台与 API 网关" },
  { id: "report", name: "报告服务", description: "报告生成与导出" },
  { id: "scheduler", name: "任务调度", description: "扫描任务队列调度" },
  { id: "database", name: "数据存储", description: "任务与结果持久化" },
] as const;
