import type { PolicyTemplate, TemplateKind } from "@/types";

export const VULN_TEMPLATE_CATEGORIES = ["全部", "系统漏洞", "Web 漏洞", "配置检查", "自定义"] as const;

export const ASSET_TAG_CATEGORIES = ["常规分类", "工程控制类分类", "CPE 分类"] as const;

export const DEFAULT_VULN_TEMPLATES: Omit<PolicyTemplate, "id" | "updatedAt">[] = [
  {
    kind: "vuln",
    category: "系统漏洞",
    name: "自动匹配扫描",
    description: "根据目标环境自动选择插件，适用于常规主机评估。",
    builtin: true,
  },
  {
    kind: "vuln",
    category: "系统漏洞",
    name: "全量漏洞扫描",
    description: "启用全部系统漏洞插件，适合全面风险排查。",
    builtin: true,
  },
  {
    kind: "vuln",
    category: "系统漏洞",
    name: "高危漏洞扫描",
    description: "仅扫描 Critical / High 级别漏洞，适合快速巡检。",
    builtin: true,
  },
  {
    kind: "vuln",
    category: "Web 漏洞",
    name: "Web 应用扫描",
    description: "针对 HTTP/HTTPS 站点的常见 Web 漏洞检测。",
    builtin: true,
  },
  {
    kind: "vuln",
    category: "配置检查",
    name: "安全配置基线",
    description: "检查常见不安全配置与弱安全策略项。",
    builtin: true,
  },
];

export const DEFAULT_ASSET_TAG_TEMPLATES: Omit<PolicyTemplate, "id" | "updatedAt">[] = [
  {
    kind: "asset-tag",
    category: "常规分类",
    name: "常规安全模板",
    description: "探测操作系统、端口服务、硬件信息、国产化资产等。",
    builtin: true,
  },
  {
    kind: "asset-tag",
    category: "常规分类",
    name: "系统软件模板",
    description: "识别系统软件、中间件与常见应用组件。",
    builtin: true,
  },
  {
    kind: "asset-tag",
    category: "常规分类",
    name: "端口服务模板",
    description: "汇总开放端口及对应服务指纹信息。",
    builtin: true,
  },
  {
    kind: "asset-tag",
    category: "工程控制类分类",
    name: "工控设备识别模板",
    description: "识别 PLC、DCS、SCADA 等工控相关资产特征。",
    builtin: true,
  },
  {
    kind: "asset-tag",
    category: "CPE 分类",
    name: "CPE 标准指纹模板",
    description: "按 CPE 规范输出软硬件组件标识信息。",
    builtin: true,
  },
];

export const DEFAULT_ASSET_LIBRARY_ITEMS: Omit<PolicyTemplate, "id" | "updatedAt">[] = [
  {
    kind: "asset-library",
    category: "常规分类",
    name: "操作系统标记库",
    description: "Windows / Linux / 国产操作系统识别规则集合。",
    builtin: true,
  },
  {
    kind: "asset-library",
    category: "常规分类",
    name: "Web 组件标记库",
    description: "常见 Web 服务器、框架与 CMS 识别规则。",
    builtin: true,
  },
  {
    kind: "asset-library",
    category: "工程控制类分类",
    name: "工控协议标记库",
    description: "Modbus、S7、BACnet 等工控协议识别条目。",
    builtin: true,
  },
  {
    kind: "asset-library",
    category: "CPE 分类",
    name: "CPE 字典条目",
    description: "CPE 2.3 命名与版本匹配规则库。",
    builtin: true,
  },
];

export function categoriesForKind(kind: TemplateKind): readonly string[] {
  if (kind === "vuln") return VULN_TEMPLATE_CATEGORIES;
  return ASSET_TAG_CATEGORIES;
}
