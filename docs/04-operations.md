# 运营说明

## 报告看板

扫描完成后在 scan-gateway 任务卡片点击 **查看报告**，包含：

- 综述（风险统计）
- 主机风险汇总
- 漏洞详情（Nuclei 优先，Nmap 开放端口为 Info）
- 端口与服务
- 附录（工具版本、免责声明）

支持浏览器 **打印 / 导出 PDF** 与 **导出 HTML**。

## 数据留存

| 位置 | 内容 | 清理 |
|------|------|------|
| `./reports/run_*/` | 原始 Nmap/Nuclei 产物 | 手动删除旧目录 |
| Docker 卷 `scan_gateway_data` | 任务列表、日志路径、报告缓存 | `docker compose down -v` |

## 安全建议

1. 生产环境务必设置强随机 `AEGIS_SCAN_API_KEY`
2. 仅扫描已授权资产
3. 限制 8090 端口访问（防火墙 / 反向代理 + TLS）
4. Docker 套接字挂载赋予网关较高权限，勿暴露到不可信网络

## 故障排查

| 现象 | 处理 |
|------|------|
| 任务一直 running | `docker ps -a` 查看扫描容器；查 scan-gateway 日志 |
| 报告为空 | 目标不可达时 Nmap 可能无开放端口；检查 `reports/run_*/` |
| 解析慢 | 大 JSONL/XML 会写入 `/data/report_cache/` 缓存 |
