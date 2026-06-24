# AegisFlow 运营与可视化指南

> 对应 `TODO.txt` → **二、详细实施步骤 → Phase 6（资产与漏洞的可视化运营）**

扫描报告上送后，控制中心（DefectDojo）会自动完成解析、去重、评级与可视化。
本文说明运营人员如何在控制台查看与处置漏洞。

---

## 1. 数据自动解析与分类（Phase 6 第 1 步）

控制中心通过 Celery worker 后台处理扫描引擎推送的 API 数据：

1. **接收**：`POST /api/v2/import-scan/` 收到 multipart 报告。
2. **解析**：自动识别扫描类型（`Nmap Scan` / `Nuclei`），
   把非结构化的 XML / JSON 解析成结构化的**资产条目**与**漏洞事件**。
3. **入库**：写入 PostgreSQL，挂在 `AEGIS_PRODUCT_NAME` 对应的
   产品 → Engagement → Test 三级结构下（`auto_create_context=true` 时自动创建）。

由于扫描引擎以 `AEGIS_PRODUCT_NAME` 归类，多次扫描同一资产的历史会
沉淀在同一产品下，便于趋势对比。

---

## 2. 漏洞去重与评级（Phase 6 第 2 步）

### 2.1 自动去重

- 上送时已设置 `close_old_findings=true`：本次未复现的旧漏洞自动标记为
  *Mitigated*（已修复），避免重复告警。
- DefectDojo 内置**哈希去重**（基于 endpoint + 漏洞类型 + 端口），同一漏洞
  多次扫描只保留一条 Finding，但保留每次扫描的时间线。

### 2.2 自动评级

漏洞按严重程度自动归类为五档：

| 等级 | 颜色 | 来源 |
|------|------|------|
| Critical（严重） | 红 | Nuclei `[critical]` 模板 / CVSS ≥ 9 |
| High（高危） | 橙 | Nuclei `[high]` |
| Medium（中危） | 黄 | Nuclei `[medium]` |
| Low（低危） | 蓝 | Nuclei `[low]` |
| Info（信息） | 灰 | Nmap 端口/服务指纹 |

可在 `AEGIS_NU_SEVERITY` 中调节扫描阶段采集的最低严重度。

---

## 3. 查看与修复（Phase 6 第 3 步）

### 3.1 登录看板

浏览器访问 `http://<server>:8080` → 顶部 **Dashboard**：

- **Findings by Severity**：五档严重度饼图。
- **Findings over time**：漏洞趋势曲线（可观察修复进度）。
- **Active Findings**：当前未处置漏洞列表。

### 3.2 进入产品

`All Products` → 选择与 `AEGIS_PRODUCT_NAME` 同名的产品 → 进入对应
Engagement（命名 `AegisFlow-YYYY-MM-DD`）→ 可见本次扫描的 Test。

### 3.3 查看漏洞证据（请求/响应报文）

> 对应 TODO 原文：「研发人员修复漏洞的直接证据 —— 容器内抓取的请求/响应数据报文对」。

点击任一 Finding，详情页可见：

- **Severity / CVSS**：评级与评分。
- **Description**：漏洞原理（来自 Nuclei 模板）。
- **Request / Response**：扫描引擎实际发出的探测请求与目标返回响应
  （扫描阶段已开启 `-irr`，包含完整交互报文对）。
- **Endpoints**：受影响的 IP:端口 / URL。
- **References**：修复参考链接（CVE / 厂商公告）。

这些报文可作为研发修复的直接证据，截图或导出附在工单中。

### 3.4 漏洞生命周期流转

Finding 状态机：

```
Active（待修复） → Under Review（复验中） → Mitigated（已修复）
                                              ↘ False Positive（误报）
                                              ↘ Accepted（已接受风险）
```

运营动作：

| 动作 | 操作 | 效果 |
|------|------|------|
| 指派负责人 | Finding → `Manage → Assign` | 推送给对应研发 |
| 标记误报 | `Close → False Positive` | 排除出指标 |
| 接受风险 | `Close → Risk Accepted` | 留痕并豁免 |
| 复测 | 下次 `aegisctl scan` 同目标 | 自动关闭未复现项 |

---

## 4. 报告导出

控制中心支持一键导出合规报告（对应架构图中的「等保合规报告 / PDF / Word / Excel」）：

1. 进入 Engagement → `Engagement → Findings`。
2. `More → Report`，选择格式：
   - **PDF**：等保 / 渗透测试报告模板。
   - **Word (.docx)**：可二次编辑。
   - **Excel (.xlsx)**：漏洞清单表。
   - **HTML**：在线预览。
3. 模板可自定义（`System Settings → Report Templates`），加入企业 Logo、
   等保条款映射等。

---

## 5. 运营最佳实践

1. **产品命名规范**：`AEGIS_PRODUCT_NAME` 按业务线 / 环境命名，如
   `生产-支付网关`、`预发布-官网`，便于横向对比。
2. **定期扫描**：用控制中心的 `celerybeat` 服务或外部 cron + `aegisctl scan`
   做周/日级周期扫描，趋势曲线才有意义。
3. **分级响应**：Critical/High 进 SLA 工单（如 24h/7d），Low/Info 季度复盘。
4. **凭据保护**：`AEGIS_DD_TOKEN` 是上送凭据，务必通过密管系统下发，
   不要硬编码进镜像或日志。
5. **历史归档**：`reports/` 是宿主机审计留存，建议定期打包至对象存储，
   并按合规要求设置保留期。
