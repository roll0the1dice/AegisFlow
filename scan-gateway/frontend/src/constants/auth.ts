import type { LoginProtocol } from "@/types";

export const LOGIN_PROTOCOLS: { value: LoginProtocol; label: string; defaultPort: number }[] = [
  { value: "SSH", label: "SSH", defaultPort: 22 },
  { value: "SMB", label: "SMB", defaultPort: 445 },
  { value: "RDP", label: "RDP", defaultPort: 3389 },
  { value: "Telnet", label: "Telnet", defaultPort: 23 },
  { value: "HTTPS", label: "HTTPS", defaultPort: 443 },
  { value: "HTTP", label: "HTTP", defaultPort: 80 },
];

export function defaultPortForProtocol(protocol: LoginProtocol): number {
  return LOGIN_PROTOCOLS.find((item) => item.value === protocol)?.defaultPort ?? 22;
}

export const CREDENTIAL_CSV_TEMPLATE = "IP,登录协议,登录端口,用户名,密码,备注\n192.168.1.10,SSH,22,admin,,\n";
