import type { HardeningTool, PasswordDictionary, PortListProfile, ReportTemplateItem } from "@/types";

export const REPORT_TEMPLATE_CATEGORIES = ["全部", "综述报告", "主机报告", "合规报告", "自定义"] as const;

export const PASSWORD_DICT_CATEGORIES = ["全部", "用户名", "密码", "用户名/密码"] as const;

export const PASSWORD_DICT_TYPE_OPTIONS = ["用户名", "密码", "用户名/密码"] as const;

export const PORT_LIST_CATEGORIES = ["全部", "常用端口", "Web 端口", "远程管理", "自定义"] as const;

export const HARDENING_TOOL_CATEGORIES = ["全部", "Linux", "Windows", "数据库", "Web 服务"] as const;

export const REPORT_SECTION_OPTIONS = ["综述摘要", "主机漏洞", "Web 漏洞", "资产统计", "风险趋势", "合规项"] as const;

export const DEFAULT_REPORT_TEMPLATES: Omit<ReportTemplateItem, "id" | "updatedAt">[] = [
  {
    category: "综述报告",
    name: "标准 HTML 综述报告",
    description: "包含扫描综述、风险分布与 Top 漏洞摘要，适合日常巡检汇报。",
    format: "html",
    sections: ["综述摘要", "主机漏洞", "风险趋势"],
    builtin: true,
  },
  {
    category: "主机报告",
    name: "主机漏洞详情报告",
    description: "按主机维度输出漏洞明细、服务信息与修复建议。",
    format: "html",
    sections: ["主机漏洞", "资产统计"],
    builtin: true,
  },
  {
    category: "综述报告",
    name: "高管摘要报告",
    description: "精简版高层汇报模板，突出关键风险与整改进度。",
    format: "pdf",
    sections: ["综述摘要", "风险趋势"],
    builtin: true,
  },
  {
    category: "合规报告",
    name: "安全配置合规报告",
    description: "对照基线检查项输出不合规条目与整改优先级。",
    format: "word",
    sections: ["合规项", "主机漏洞"],
    builtin: true,
  },
  {
    category: "自定义",
    name: "多任务合并报告",
    description: "支持多扫描任务合并输出，含资产统计章节。",
    format: "html",
    sections: ["综述摘要", "主机漏洞", "Web 漏洞", "资产统计"],
    builtin: true,
  },
];

export const DEFAULT_PASSWORD_DICTS: Omit<PasswordDictionary, "id" | "updatedAt" | "wordCount">[] = [
  {
    category: "用户名",
    name: "Memcached默认用户",
    description: "Memcached 服务常见默认用户名。",
    entries: "root\nadmin\nmemcached",
    builtin: true,
  },
  {
    category: "用户名",
    name: "Weblogic服务默认用户",
    description: "Weblogic 中间件默认管理账号。",
    entries: "weblogic\nsystem\noperator\nmonitor",
    builtin: true,
  },
  {
    category: "用户名",
    name: "Sybase数据库服务默认用户",
    description: "Sybase 数据库默认用户列表。",
    entries: "sa\nsybase\ndbo",
    builtin: true,
  },
  {
    category: "用户名",
    name: "DB2数据库服务默认用户",
    description: "IBM DB2 数据库默认账号。",
    entries: "db2admin\ndasusr1\ndb2inst1",
    builtin: true,
  },
  {
    category: "用户名",
    name: "Oracle数据库服务默认用户",
    description: "Oracle 数据库常见默认用户。",
    entries: "sys\nsystem\nscott\nhr",
    builtin: true,
  },
  {
    category: "用户名",
    name: "PostgreSQL数据库服务默认用户",
    description: "PostgreSQL 默认管理用户。",
    entries: "postgres\nadmin",
    builtin: true,
  },
  {
    category: "用户名",
    name: "MySQL数据库服务默认用户",
    description: "MySQL / MariaDB 默认账号。",
    entries: "root\nmysql\nadmin",
    builtin: true,
  },
  {
    category: "用户名",
    name: "SQL Server数据库服务默认用户",
    description: "Microsoft SQL Server 默认账号。",
    entries: "sa\nadministrator",
    builtin: true,
  },
  {
    category: "密码",
    name: "常见弱口令",
    description: "互联网常见弱密码，适用于通用弱口令检测。",
    entries: "123456\npassword\nadmin\n123456789\n12345678\nqwerty\n111111",
    builtin: true,
  },
  {
    category: "用户名/密码",
    name: "默认账号密码组合",
    description: "常见设备与应用的出厂默认账号密码对。",
    entries: "admin:admin\nroot:root\nadmin:123456\nguest:guest\ntomcat:tomcat",
    builtin: true,
  },
];

export const DEFAULT_PORT_LISTS: Omit<PortListProfile, "id" | "updatedAt" | "portCount">[] = [
  {
    category: "常用端口",
    name: "常用端口扫描",
    description: "覆盖最常见的 1–1024 端口，适合常规主机评估。",
    ports: "1-1024",
    builtin: true,
  },
  {
    category: "Web 端口",
    name: "Web 服务端口",
    description: "HTTP/HTTPS 及常见 Web 代理与容器端口。",
    ports: "80,443,8080,8443,8000,8888,9000,9443",
    builtin: true,
  },
  {
    category: "远程管理",
    name: "远程管理端口",
    description: "SSH、RDP、VNC 等远程登录与管理服务端口。",
    ports: "21,22,23,3389,5900,5901,5985,5986",
    builtin: true,
  },
  {
    category: "常用端口",
    name: "全端口扫描",
    description: "1–65535 全范围端口，适合深度排查（耗时较长）。",
    ports: "1-65535",
    builtin: true,
  },
];

export const DEFAULT_HARDENING_TOOLS: Omit<HardeningTool, "id" | "updatedAt">[] = [
  {
    category: "Linux",
    name: "Linux 基线加固脚本",
    description: "自动化执行账户、SSH、防火墙等基线加固项。",
    platform: "Linux",
    version: "1.2.0",
    fileSize: "128 KB",
    builtin: true,
  },
  {
    category: "Windows",
    name: "Windows 安全加固工具包",
    description: "含注册表、组策略与审计策略一键加固配置。",
    platform: "Windows",
    version: "2.0.1",
    fileSize: "2.4 MB",
    builtin: true,
  },
  {
    category: "数据库",
    name: "数据库安全加固指南",
    description: "MySQL / PostgreSQL / Oracle 通用加固 checklist 与脚本。",
    platform: "跨平台",
    version: "1.0.3",
    fileSize: "356 KB",
    builtin: true,
  },
  {
    category: "Web 服务",
    name: "Web 服务器加固工具",
    description: "Nginx / Apache / IIS 安全配置模板与检测脚本。",
    platform: "跨平台",
    version: "1.1.0",
    fileSize: "512 KB",
    builtin: true,
  },
];

export function countPasswordEntries(text: string): number {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean).length;
}

export function countPorts(spec: string): number {
  const parts = spec.split(/[,，\s]+/).filter(Boolean);
  let total = 0;
  for (const part of parts) {
    const range = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (range) {
      const start = Number(range[1]);
      const end = Number(range[2]);
      if (start <= end) total += end - start + 1;
    } else if (/^\d+$/.test(part)) {
      total += 1;
    }
  }
  return total;
}
