export type ScanStatus = "queued" | "running" | "succeeded" | "failed";

export type ViewId =
  | "new-task"
  | "tasks"
  | "reports"
  | "dashboard"
  | "alerts"
  | "assets"
  | "auth"
  | "templates"
  | "system-status"
  | "system-config"
  | "system-service"
  | "system-users"
  | "system-tools"
  | "linkage-security"
  | "linkage-agent";

export type AlertSeverity = "info" | "low" | "medium" | "high" | "critical";

export interface AppConfig {
  product_name: string;
  requires_auth: boolean;
  image: string;
  report_enabled: boolean;
  reports_dir: string;
}

export interface Scan {
  id: string;
  targets: string[];
  product_name?: string;
  status: ScanStatus;
  created_at?: string;
  finished_at?: string;
  error?: string;
}

export interface ReportRun {
  scan_id?: string;
  run_dir?: string;
  scan?: Scan;
}

export interface VulnSummary {
  total?: number;
  critical?: number;
  high?: number;
  medium?: number;
  low?: number;
  info?: number;
}

export interface ReportSummary {
  hosts_up?: number;
  hosts_total?: number;
  ports_open?: number;
  vulnerabilities?: VulnSummary;
}

export interface ReportHost {
  address?: string;
  hostname?: string;
  state?: string;
  ports_open?: number;
  max_severity?: string;
  vuln_count?: number;
}

export interface ReportPort {
  host?: string;
  port?: number;
  protocol?: string;
  service?: string;
  product?: string;
  state?: string;
}

export interface ReportFinding {
  title?: string;
  cve?: string[];
  severity?: string;
  host?: string;
  source?: string;
  port?: number;
  url?: string;
  description?: string;
}

export interface AssetTreeNode {
  id: string;
  label: string;
  type: "root" | "product" | "scan" | "host";
  productName?: string;
  scanId?: string;
  hostAddress?: string;
  children?: AssetTreeNode[];
}

export interface ServiceVulnRow {
  service: string;
  high: number;
  medium: number;
  low: number;
  total: number;
}

export interface AssetScopeData {
  label: string;
  hostCount: number;
  hostsUp: number;
  vulnTotal: number;
  riskScore: number;
  hostBuckets: Record<string, number>;
  serviceRows: ServiceVulnRow[];
  hosts: ReportHost[];
  findings: ReportFinding[];
  undetected: number;
}

export interface ScanReport {
  summary?: ReportSummary | null;
  meta?: {
    scan_id?: string;
    run_dir?: string;
    product_name?: string;
    targets?: string[];
    finished_at?: string;
    started_at?: string;
  };
  hosts?: ReportHost[];
  ports?: ReportPort[];
  findings?: ReportFinding[];
}

export type LoginProtocol = "SSH" | "SMB" | "RDP" | "Telnet" | "HTTPS" | "HTTP";

export interface AuthCredential {
  id: string;
  ip: string;
  protocol: LoginProtocol;
  port: number;
  username: string;
  password?: string;
  remark?: string;
  updatedAt?: string;
}

export type TemplateKind = "vuln" | "asset-tag" | "asset-library";

export interface PolicyTemplate {
  id: string;
  kind: TemplateKind;
  category: string;
  name: string;
  description: string;
  builtin?: boolean;
  updatedAt?: string;
}

export type ReportFormat = "html" | "pdf" | "word" | "excel";

export interface ReportTemplateItem {
  id: string;
  category: string;
  name: string;
  description: string;
  format: ReportFormat;
  sections: string[];
  builtin?: boolean;
  updatedAt?: string;
}

export interface PasswordDictionary {
  id: string;
  category: string;
  name: string;
  description: string;
  entries: string;
  wordCount: number;
  builtin?: boolean;
  updatedAt?: string;
}

export type PortProtocol = "tcp" | "udp";

export interface PortEntry {
  id: string;
  service: string;
  port: number;
  protocol: PortProtocol;
  builtin?: boolean;
}

/** @deprecated legacy profile model */
export interface PortListProfile {
  id: string;
  category: string;
  name: string;
  description: string;
  ports: string;
  portCount: number;
  builtin?: boolean;
  updatedAt?: string;
}

export interface HardeningTool {
  id: string;
  category: string;
  name: string;
  description: string;
  platform: string;
  version: string;
  fileSize?: string;
  builtin?: boolean;
  updatedAt?: string;
}

export interface AlertItem {
  id: string;
  scanId: string;
  title: string;
  riskType: string;
  host: string;
  discoveredAt: string;
  owner: string;
  status: "new" | "confirmed" | "ignored";
  severity: AlertSeverity;
}

export interface ReportListItem {
  scanId: string;
  name: string;
  type: string;
  content: string;
  subContent: string;
  format: string;
  time?: string;
  progress: number;
  status: ScanStatus;
  runDir: string;
}

export interface TaskCard {
  id: string;
  title: string;
  hot?: boolean;
  enabled: boolean;
  icon?: string;
  desc?: string;
}

export interface DashboardData {
  vulnTotal: number;
  ipTotal: number;
  riskScore: number;
  hostBuckets: Record<string, number>;
  trendDates: string[];
  trendScores: number[];
  dailyHostBuckets: Record<string, Record<string, number>>;
}

export interface NetworkInterface {
  id: string;
  name: string;
  active: boolean;
  ipv4: string;
  ipv4Mask: string;
  ipv4Gateway: string;
  ipv6: string;
  ipv6Gateway: string;
  mode: string;
  speed: string;
}

export interface DnsConfig {
  primary: string;
  secondary: string;
  domainList: string;
}

export interface RouteEntry {
  id: string;
  destination: string;
  gateway: string;
  interface: string;
  metric: string;
}

export interface SystemSettings {
  hostname: string;
  timezone: string;
  ntpServer: string;
  language: string;
  sessionTimeout: number;
}

export interface TaskSettings {
  maxConcurrent: number;
  defaultTimeout: number;
  autoRetry: boolean;
  retryCount: number;
  resultRetentionDays: number;
}

export interface SystemConfigData {
  interfaces: NetworkInterface[];
  dns: DnsConfig;
  hosts: string;
  routes: RouteEntry[];
  system: SystemSettings;
  task: TaskSettings;
}

export interface SystemStatusMetrics {
  cpu: number;
  memory: number;
  disk: number;
  uptime: string;
  hostname: string;
  version: string;
  updatedAt: string;
}

export interface SystemServiceRow {
  id: string;
  name: string;
  status: "running" | "stopped" | "warning";
  description: string;
}

export type UpgradeInstallMode = "auto" | "review" | "off";

export type UpgradeCycle = "daily" | "weekly" | "monthly";

export interface ScheduledUpgradeSettings {
  upgradeUrl: string;
  cycle: UpgradeCycle;
  updateTime: string;
  installMode: UpgradeInstallMode;
  useHttpProxy: boolean;
}

export interface ImmediateUpgradeOptions {
  systemPackage: boolean;
  systemPlugin: boolean;
  webPlugin: boolean;
  assetFingerprint: boolean;
}

export interface UpgradeHistoryItem {
  id: string;
  title: string;
  version: string;
  time: string;
  status: "success" | "failed" | "pending";
}

export interface SystemServiceData {
  scheduled: ScheduledUpgradeSettings;
  immediate: ImmediateUpgradeOptions;
  availableUpdates: number;
  lastCheckAt: string;
  history: UpgradeHistoryItem[];
}

export interface DiagnosisResult {
  id: string;
  name: string;
  status: "ok" | "warn" | "fail";
  message: string;
  checkedAt: string;
}

export type AdminUserRole = "系统管理员" | "审计管理员" | "安全管理员";

export type AdminUserStatus = "active" | "disabled";

export interface AdminUser {
  id: string;
  account: string;
  displayName: string;
  role: AdminUserRole;
  status: AdminUserStatus;
  builtin?: boolean;
  updatedAt?: string;
}

export type AgentLinkageMode = "solution" | "standalone";

export interface AgentLinkageConfig {
  mode: AgentLinkageMode;
  platformUrl?: string;
  agentServerHost?: string;
  updatedAt?: string;
}

export interface SecurityCenterConfig {
  enabled: boolean;
  platformName: string;
  apiUrl: string;
  apiKey: string;
  syncVuln: boolean;
  syncAlert: boolean;
  syncAsset: boolean;
  updatedAt?: string;
}

export interface LinkageConfigData {
  agent: AgentLinkageConfig;
  security: SecurityCenterConfig;
}
