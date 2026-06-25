export type NetworkToolKind =
  | "ping"
  | "traceroute"
  | "dig"
  | "nmap"
  | "telnet"
  | "ssh"
  | "fingerprint"
  | "curl";

export interface NetworkToolDef {
  id: NetworkToolKind;
  label: string;
  placeholder: string;
  help: string;
}

export const NETWORK_TOOLS: NetworkToolDef[] = [
  {
    id: "ping",
    label: "Ping",
    placeholder: "IP 地址或域名，如 172.16.0.1",
    help: "使用 ICMP 检测目标主机是否可达及往返时延。",
  },
  {
    id: "traceroute",
    label: "Traceroute",
    placeholder: "IP 地址或域名",
    help: "跟踪数据包到达目标主机所经过的路由路径。",
  },
  {
    id: "dig",
    label: "Dig",
    placeholder: "域名，如 example.com",
    help: "查询 DNS 解析记录（A/AAAA/MX 等）。",
  },
  {
    id: "nmap",
    label: "Nmap",
    placeholder: "IP 地址或域名",
    help: "扫描目标常见开放端口与服务指纹（模拟输出）。",
  },
  {
    id: "telnet",
    label: "Telnet",
    placeholder: "host:port，如 172.16.0.1:23",
    help: "测试 TCP 端口连通性（Telnet 探测）。",
  },
  {
    id: "ssh",
    label: "SSH",
    placeholder: "host:port，如 172.16.0.1:22",
    help: "测试 SSH 服务端口是否可达。",
  },
  {
    id: "fingerprint",
    label: "指纹调查",
    placeholder: "IP 地址或 URL",
    help: "收集目标操作系统、服务与应用指纹信息（模拟）。",
  },
  {
    id: "curl",
    label: "Curl",
    placeholder: "URL，如 http://172.16.0.1/",
    help: "发起 HTTP/HTTPS 请求并返回响应头信息（模拟）。",
  },
];

function hostLabel(target: string): string {
  const t = target.trim() || "127.0.0.1";
  return t.includes("://") ? t : t.split(":")[0];
}

export async function runNetworkTool(kind: NetworkToolKind, target: string): Promise<string> {
  await new Promise((r) => setTimeout(r, 400 + Math.random() * 400));
  const t = target.trim();
  if (!t) return "错误：请输入目标地址。";

  const host = hostLabel(t);
  const now = new Date().toLocaleString("zh-CN");

  switch (kind) {
    case "ping":
      return [
        `PING ${host} (${host}) 56(84) bytes of data.`,
        `64 bytes from ${host}: icmp_seq=1 ttl=64 time=0.412 ms`,
        `64 bytes from ${host}: icmp_seq=2 ttl=64 time=0.389 ms`,
        `64 bytes from ${host}: icmp_seq=3 ttl=64 time=0.401 ms`,
        `64 bytes from ${host}: icmp_seq=4 ttl=64 time=0.395 ms`,
        "",
        `--- ${host} ping statistics ---`,
        "4 packets transmitted, 4 received, 0% packet loss",
        "rtt min/avg/max/mdev = 0.389/0.399/0.412/0.009 ms",
        `[${now}] 模拟输出`,
      ].join("\n");

    case "traceroute":
      return [
        `traceroute to ${host} (${host}), 30 hops max, 60 byte packets`,
        " 1  gateway (172.16.0.1)  0.312 ms  0.298 ms  0.287 ms",
        " 2  10.0.0.1 (10.0.0.1)  1.204 ms  1.189 ms  1.176 ms",
        " 3  202.96.68.1 (202.96.68.1)  8.421 ms  8.390 ms  8.377 ms",
        ` 4  ${host} (${host})  12.105 ms  12.088 ms  12.071 ms`,
        `[${now}] 模拟输出`,
      ].join("\n");

    case "dig":
      return [
        `; <<>> DiG 9.18 <<>> ${t}`,
        ";; global options: +cmd",
        `;; Got answer:`,
        `;; ->>HEADER<<- opcode: QUERY, status: NOERROR, id: 12345`,
        `;; QUESTION SECTION:`,
        `;${host}.\t\tIN\tA`,
        "",
        ";; ANSWER SECTION:",
        `${host}.\t\t300\tIN\tA\t93.184.216.34`,
        "",
        ";; Query time: 18 msec",
        `[${now}] 模拟输出`,
      ].join("\n");

    case "nmap":
      return [
        `Starting Nmap 7.94 ( https://nmap.org ) at ${now}`,
        `Nmap scan report for ${host} (${host})`,
        "Host is up (0.00089s latency).",
        "",
        "PORT     STATE SERVICE",
        "22/tcp   open  ssh",
        "80/tcp   open  http",
        "443/tcp  open  https",
        "3306/tcp closed mysql",
        "",
        "Nmap done: 1 IP address (1 host up) scanned in 2.11 seconds",
        "[模拟输出]",
      ].join("\n");

    case "telnet": {
      const [h, p = "23"] = t.split(":");
      return [
        `Trying ${h}...`,
        `Connected to ${h}.`,
        `Escape character is '^]'.`,
        `[端口 ${p} TCP 连通性正常]`,
        `[${now}] 模拟输出`,
      ].join("\n");
    }

    case "ssh": {
      const [h, p = "22"] = t.split(":");
      return [
        `Connecting to ${h}:${p}...`,
        "SSH-2.0-OpenSSH_8.9p1 Ubuntu-3ubuntu0.6",
        `[端口 ${p} 可达，SSH 服务响应正常]`,
        `[${now}] 模拟输出`,
      ].join("\n");
    }

    case "fingerprint":
      return [
        `目标: ${t}`,
        "操作系统: Linux 3.10 - 5.15",
        "开放端口: 22/ssh, 80/http, 443/https",
        "Web 服务器: nginx/1.24.0",
        "应用指纹: 未识别 CMS",
        `[${now}] 模拟指纹调查结果`,
      ].join("\n");

    case "curl":
      return [
        `*   Trying ${host}...`,
        "* Connected to host port 80",
        "> GET / HTTP/1.1",
        `> Host: ${host}`,
        "> User-Agent: curl/8.5.0",
        "> Accept: */*",
        "",
        "< HTTP/1.1 200 OK",
        "< Server: nginx/1.24.0",
        "< Content-Type: text/html",
        "< Content-Length: 612",
        "",
        `[${now}] 模拟输出（未下载响应体）`,
      ].join("\n");

    default:
      return "未知工具。";
  }
}

export function toolResultTitle(kind: NetworkToolKind): string {
  const map: Record<NetworkToolKind, string> = {
    ping: "Ping 结果",
    traceroute: "Traceroute 结果",
    dig: "Dig 结果",
    nmap: "Nmap 结果",
    telnet: "Telnet 结果",
    ssh: "SSH 结果",
    fingerprint: "指纹调查结果",
    curl: "Curl 结果",
  };
  return map[kind];
}
