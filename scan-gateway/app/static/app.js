const API_KEY_STORAGE = "aegisflow_scan_api_key";

const els = {
  authPanel: document.getElementById("auth-panel"),
  apiKeyInput: document.getElementById("api-key-input"),
  apiKeySave: document.getElementById("api-key-save"),
  scanForm: document.getElementById("scan-form"),
  targets: document.getElementById("targets"),
  productName: document.getElementById("product-name-input"),
  submitBtn: document.getElementById("submit-btn"),
  formMessage: document.getElementById("form-message"),
  scanList: document.getElementById("scan-list"),
  refreshBtn: document.getElementById("refresh-btn"),
  productNameMeta: document.getElementById("product-name"),
  imageName: document.getElementById("image-name"),
  ddLink: document.getElementById("dd-link"),
  logDialog: document.getElementById("log-dialog"),
  logContent: document.getElementById("log-content"),
  logClose: document.getElementById("log-close"),
  logStatus: document.getElementById("log-status"),
};

let pollTimer = null;
let logPollTimer = null;
let requiresAuth = false;
let activeLogScanId = null;
let scanStatusById = new Map();

function getApiKey() {
  return sessionStorage.getItem(API_KEY_STORAGE) || "";
}

function headers() {
  const h = { "Content-Type": "application/json" };
  const key = getApiKey();
  if (key) h["X-API-Key"] = key;
  return h;
}

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { ...headers(), ...(options.headers || {}) },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(data.detail || `请求失败 (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return data;
}

function showMessage(text, ok = true) {
  els.formMessage.textContent = text;
  els.formMessage.className = `message ${ok ? "ok" : "err"}`;
}

function formatTime(iso) {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString("zh-CN");
  } catch {
    return iso;
  }
}

function statusLabel(status) {
  const map = {
    running: "运行中",
    succeeded: "已完成",
    failed: "失败",
    queued: "排队中",
  };
  return map[status] || status;
}

function stopLogPolling() {
  if (logPollTimer) {
    clearInterval(logPollTimer);
    logPollTimer = null;
  }
  activeLogScanId = null;
  if (els.logStatus) els.logStatus.textContent = "";
}

async function refreshLogContent(scanId) {
  const { logs } = await api(`/api/scans/${scanId}/logs`);
  els.logContent.textContent = logs || "（暂无日志）";
  els.logContent.scrollTop = els.logContent.scrollHeight;

  const status = scanStatusById.get(scanId);
  if (els.logStatus) {
    els.logStatus.textContent =
      status === "running" ? "实时刷新中…" : "扫描已结束";
  }
  if (status && status !== "running") {
    stopLogPolling();
  }
}

async function openLogDialog(scanId) {
  activeLogScanId = scanId;
  stopLogPolling();
  activeLogScanId = scanId;

  try {
    await refreshLogContent(scanId);
    els.logDialog.showModal();

    const status = scanStatusById.get(scanId);
    if (status === "running") {
      logPollTimer = setInterval(() => {
        refreshLogContent(scanId).catch((err) => {
          if (els.logStatus) els.logStatus.textContent = err.message;
        });
      }, 2500);
    }
  } catch (err) {
    showMessage(err.message, false);
  }
}

function renderScans(scans) {
  scanStatusById = new Map(scans.map((s) => [String(s.id), s.status]));

  if (!scans.length) {
    els.scanList.innerHTML = '<p class="empty">暂无任务，请在左侧提交扫描目标。</p>';
    return;
  }

  els.scanList.innerHTML = scans
    .map(
      (scan) => `
      <article class="scan-item">
        <div class="scan-item-head">
          <strong>#${scan.id}</strong>
          <span class="badge ${scan.status}">${statusLabel(scan.status)}</span>
        </div>
        <p class="scan-targets">${(scan.targets || []).join(" · ")}</p>
        ${scan.product_name ? `<p class="scan-targets">产品：${scan.product_name}</p>` : ""}
        <p class="scan-targets">创建：${formatTime(scan.created_at)}${scan.finished_at ? ` · 结束：${formatTime(scan.finished_at)}` : ""}</p>
        ${scan.error ? `<p class="scan-targets scan-error">${scan.error}</p>` : ""}
        <div class="scan-actions">
          <button class="btn btn-ghost btn-small" data-log="${scan.id}" type="button">${scan.status === "running" ? "查看实时日志" : "查看日志"}</button>
        </div>
      </article>`
    )
    .join("");

  els.scanList.querySelectorAll("[data-log]").forEach((btn) => {
    btn.addEventListener("click", () => openLogDialog(btn.getAttribute("data-log")));
  });
}

async function loadScans() {
  try {
    const scans = await api("/api/scans");
    renderScans(scans);

    if (activeLogScanId && els.logDialog.open) {
      const active = scans.find((s) => String(s.id) === String(activeLogScanId));
      if (active && active.status === "running" && !logPollTimer) {
        logPollTimer = setInterval(() => {
          refreshLogContent(activeLogScanId).catch(() => {});
        }, 2500);
      }
    }
  } catch (err) {
    if (requiresAuth && err.status === 401) {
      sessionStorage.removeItem(API_KEY_STORAGE);
      els.authPanel.classList.remove("hidden");
      return;
    }
    els.scanList.innerHTML = `<p class="empty">${err.message}</p>`;
  }
}

async function bootstrap() {
  const config = await api("/api/config");
  requiresAuth = !!config.requires_auth;
  els.productNameMeta.textContent = config.product_name;
  els.productName.value = config.product_name;
  els.imageName.textContent = config.image;
  els.ddLink.href = config.dd_url;

  const savedKey = getApiKey();
  if (requiresAuth && !savedKey) {
    els.authPanel.classList.remove("hidden");
    return;
  }

  await loadScans();
  pollTimer = setInterval(loadScans, 4000);
}

els.apiKeySave.addEventListener("click", async () => {
  const key = els.apiKeyInput.value.trim();
  if (!key) return;
  sessionStorage.setItem(API_KEY_STORAGE, key);
  els.authPanel.classList.add("hidden");
  try {
    await loadScans();
    if (!pollTimer) pollTimer = setInterval(loadScans, 4000);
  } catch (err) {
    showMessage(err.message, false);
  }
});

els.scanForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const lines = els.targets.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const productName = els.productName.value.trim();

  els.submitBtn.disabled = true;
  showMessage("正在启动扫描容器…", true);

  try {
    const body = { targets: lines };
    if (productName) body.product_name = productName;

    const scan = await api("/api/scans", {
      method: "POST",
      body: JSON.stringify(body),
    });
    showMessage(`扫描已启动（任务 #${scan.id}）`, true);
    els.targets.value = "";
    await loadScans();
  } catch (err) {
    if (requiresAuth && err.status === 401) {
      sessionStorage.removeItem(API_KEY_STORAGE);
      els.authPanel.classList.remove("hidden");
    }
    showMessage(err.message, false);
  } finally {
    els.submitBtn.disabled = false;
  }
});

els.refreshBtn.addEventListener("click", loadScans);
els.logClose.addEventListener("click", () => {
  stopLogPolling();
  els.logDialog.close();
});
els.logDialog.addEventListener("close", stopLogPolling);

bootstrap().catch((err) => {
  showMessage(`初始化失败: ${err.message}`, false);
});
