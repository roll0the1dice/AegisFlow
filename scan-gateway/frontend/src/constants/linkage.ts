import type { LinkageConfigData } from "@/types";

export const AGENT_MODE_OPTIONS: { value: LinkageConfigData["agent"]["mode"]; label: string; hint: string }[] = [
  {
    value: "solution",
    label: "solution 平台解决方案",
    hint: "RSAS 通过与平台接口调用 Agent 集群进行扫描",
  },
  {
    value: "standalone",
    label: "standalone 单产品方案",
    hint: "RSAS 启用本地 Agent 服务器，注入并管理 Agent 进行扫描",
  },
];

export function buildDefaultLinkageConfig(): LinkageConfigData {
  return {
    agent: {
      mode: "solution",
      platformUrl: "https://platform.example.com/api/agent",
      agentServerHost: "127.0.0.1:8443",
      updatedAt: new Date().toISOString(),
    },
    security: {
      enabled: false,
      platformName: "安全运营中心",
      apiUrl: "https://soc.example.com/api/v1/events",
      apiKey: "",
      syncVuln: true,
      syncAlert: true,
      syncAsset: false,
      updatedAt: new Date().toISOString(),
    },
  };
}
