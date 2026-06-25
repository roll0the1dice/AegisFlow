import type { TaskCard } from "@/types";

export const TASK_CARDS: { types: TaskCard[]; quick: TaskCard[] } = {
  types: [
    {
      id: "assessment",
      title: "评估任务",
      hot: true,
      enabled: true,
      icon: "shield",
      desc: "Nmap + Nuclei 综合评估",
    },
    { id: "network", title: "网络任务", hot: true, enabled: true, icon: "network" },
    { id: "web", title: "Web应用扫描", enabled: true, icon: "globe" },
    { id: "web-asset", title: "Web资产探测", enabled: false },
    { id: "web-verify", title: "Web漏洞验证", enabled: false },
    { id: "host-asset", title: "主机资产探测", enabled: false },
    { id: "host-verify", title: "系统漏洞验证", enabled: false },
    { id: "host-alive", title: "主机存活扫描", enabled: false },
    { id: "password", title: "口令猜测", enabled: false },
  ],
  quick: [
    { id: "cloud", title: "云计算扫描", enabled: false },
    { id: "bigdata", title: "大数据扫描", enabled: false },
    { id: "iot", title: "物联网扫描", enabled: false },
    { id: "emergency", title: "紧急漏洞扫描", enabled: true, icon: "alert" },
  ],
};

export const SCAN_DIALOG_TITLES: Record<string, string> = {
  assessment: "评估任务",
  network: "网络任务",
  web: "Web应用扫描",
  emergency: "紧急漏洞扫描",
};
