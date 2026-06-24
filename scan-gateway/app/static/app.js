const API_KEY_STORAGE = "aegisflow_scan_api_key";

const els = {
  authPanel: document.getElementById("auth-panel"),
  apiKeyInput: document.getElementById("api-key-input"),
  apiKeySave: document.getElementById("api-key-save"),
  scanForm: document.getElementById("scan-form"),
  targets: document.getElementById("targets"),
  submitBtn: document.getElementById("submit-btn"),
  formMessage: document.getElementById("form-message"),
  scanList: document.getElementById("scan-list"),
  refreshBtn: document.getElementById("refresh-btn"),
  productName: document.getElementById("product-name"),
  imageName: document.getElementById("image-name"),
  ddLink: document.getElementById("dd-link"),
  logDialog: document.getElementById("log-dialog"),
  logContent: document.getElementById("log-content"),
  logClose: document.getElementById("log-close"),
};

let pollTimer = null;
let requiresAuth = false;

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
    throw new Error(data.detail || `请求失败 (${res.status})`);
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

function renderScans(scans) {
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
        <p class="scan-targets">创建：${formatTime(scan.created_at)}${scan.finished_at ? ` · 结束：${formatTime(scan.finished_at)}` : ""}</p>
        ${scan.error ? `<p class="scan-targets" style="color:#fca5a5">${scan.error}</p>` : ""}
        <div style="margin-top:10px;display:flex;gap:8px">
          <button class="btn btn-ghost btn-small" data-log="${scan.id}" type="button">查看日志</button>
        </div>
      </article>`
    )
    .join("");

  els.scanList.querySelectorAll("[data-log]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-log");
      try {
        const { logs } = await api(`/api/scans/${id}/logs`);
        els.logContent.textContent = logs || "（暂无日志）";
        els.logDialog.showModal();
      } catch (err) {
        showMessage(err.message, false);
      }
    });
  });
}

async function loadScans() {
  try {
    const scans = await api("/api/scans");
    renderScans(scans);
  } catch (err) {
    if (requiresAuth && err.message.includes("401")) {
      els.authPanel.classList.remove("hidden");
      return;
    }
    els.scanList.innerHTML = `<p class="empty">${err.message}</p>`;
  }
}

async function bootstrap() {
  const config = await api("/api/config");
  requiresAuth = !!config.requires_auth;
  els.productName.textContent = config.product_name;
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
  await loadScans();
  if (!pollTimer) pollTimer = setInterval(loadScans, 4000);
});

els.scanForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const lines = els.targets.value
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);

  els.submitBtn.disabled = true;
  showMessage("正在启动扫描容器…", true);

  try {
    const scan = await api("/api/scans", {
      method: "POST",
      body: JSON.stringify({ targets: lines }),
    });
    showMessage(`扫描已启动（任务 #${scan.id}）`, true);
    els.targets.value = "";
    await loadScans();
  } catch (err) {
    showMessage(err.message, false);
  } finally {
    els.submitBtn.disabled = false;
  }
});

els.refreshBtn.addEventListener("click", loadScans);
els.logClose.addEventListener("click", () => els.logDialog.close());

bootstrap().catch((err) => {
  showMessage(`初始化失败: ${err.message}`, false);
});
