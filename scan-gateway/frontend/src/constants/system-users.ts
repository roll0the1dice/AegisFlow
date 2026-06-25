import type { AdminUser, AdminUserRole } from "@/types";

export const ADMIN_ROLE_OPTIONS: AdminUserRole[] = ["系统管理员", "审计管理员", "安全管理员"];

export const DEFAULT_ADMIN_USERS: Omit<AdminUser, "id" | "updatedAt">[] = [
  {
    account: "admin",
    displayName: "admin",
    role: "系统管理员",
    status: "active",
    builtin: true,
  },
  {
    account: "auditor",
    displayName: "auditor",
    role: "审计管理员",
    status: "disabled",
    builtin: true,
  },
];
