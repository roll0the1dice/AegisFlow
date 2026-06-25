import { useCallback, useEffect, useState } from "react";
import { fetchConfig, getApiKey } from "@/lib/api";
import { AppProvider, useApp } from "@/context/AppContext";
import { Topbar } from "@/components/layout/Topbar";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatusBar } from "@/components/layout/StatusBar";
import { AuthDialog, useLogout } from "@/components/dialogs/AuthDialog";
import { AboutDialog } from "@/components/dialogs/AboutDialog";
import { ScanDialog } from "@/components/dialogs/ScanDialog";
import { LogDialog } from "@/components/dialogs/LogDialog";
import { ReportDialog } from "@/components/dialogs/ReportDialog";
import { NewTaskView } from "@/views/NewTaskView";
import { TasksView } from "@/views/TasksView";
import { DashboardView } from "@/views/DashboardView";
import { AlertsView } from "@/views/AlertsView";
import { ReportsView } from "@/views/ReportsView";
import { AssetsView } from "@/views/AssetsView";
import { AuthView } from "@/views/AuthView";
import { TemplatesView } from "@/views/TemplatesView";
import { SystemStatusView } from "@/views/SystemStatusView";
import { SystemConfigView } from "@/views/SystemConfigView";
import { SystemServiceView } from "@/views/SystemServiceView";
import { SystemUsersView } from "@/views/SystemUsersView";
import { SystemToolsView } from "@/views/SystemToolsView";
import { LinkageSecurityView } from "@/views/LinkageSecurityView";
import { LinkageAgentView } from "@/views/LinkageAgentView";
import type { AppConfig } from "@/types";

function AppShell() {
  const {
    config,
    activeView,
    setActiveView,
    requiresAuth,
    showAuthDialog,
    setShowAuthDialog,
    onAuthRequired,
  } = useApp();

  const [statusTime, setStatusTime] = useState(new Date().toLocaleString("zh-CN"));
  const [aboutOpen, setAboutOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [scanTaskId, setScanTaskId] = useState("assessment");
  const [logOpen, setLogOpen] = useState(false);
  const [logScanId, setLogScanId] = useState<string | null>(null);
  const [logRunning, setLogRunning] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportScanId, setReportScanId] = useState<string | null>(null);
  const [tasksRefreshKey, setTasksRefreshKey] = useState(0);

  const logout = useLogout(requiresAuth, onAuthRequired);

  useEffect(() => {
    const timer = setInterval(() => setStatusTime(new Date().toLocaleString("zh-CN")), 30000);
    return () => clearInterval(timer);
  }, []);

  const openScan = (taskId: string) => {
    setScanTaskId(taskId);
    setScanOpen(true);
  };

  const openLog = (scanId: string, isRunning: boolean) => {
    setLogScanId(scanId);
    setLogRunning(isRunning);
    setLogOpen(true);
  };

  const openReport = (scanId: string) => {
    setReportScanId(scanId);
    setReportOpen(true);
  };

  const handleScanStarted = useCallback(() => {
    setActiveView("tasks");
    setTasksRefreshKey((k) => k + 1);
  }, [setActiveView]);

  return (
    <div className="app-shell">
      <Topbar
        onApiKey={() => setShowAuthDialog(true)}
        onAbout={() => setAboutOpen(true)}
        onLogout={logout}
      />
      <div className="body-wrap">
        <Sidebar activeView={activeView} onNavigate={setActiveView} />
        <main className="main-content">
          {activeView === "new-task" ? <NewTaskView onScan={openScan} /> : null}
          <TasksView
            key={tasksRefreshKey}
            active={activeView === "tasks"}
            defaultProduct={config?.product_name || "AegisFlow-Default-Product"}
            requiresAuth={requiresAuth}
            onAuthRequired={onAuthRequired}
            onOpenLog={openLog}
            onOpenReport={openReport}
          />
          <DashboardView active={activeView === "dashboard"} requiresAuth={requiresAuth} onAuthRequired={onAuthRequired} />
          <AlertsView
            active={activeView === "alerts"}
            requiresAuth={requiresAuth}
            onAuthRequired={onAuthRequired}
            onOpenReport={openReport}
          />
          <ReportsView
            active={activeView === "reports"}
            requiresAuth={requiresAuth}
            onAuthRequired={onAuthRequired}
            onOpenReport={openReport}
          />
          <AssetsView
            active={activeView === "assets"}
            requiresAuth={requiresAuth}
            onAuthRequired={onAuthRequired}
          />
          <AuthView active={activeView === "auth"} />
          <TemplatesView active={activeView === "templates"} />
          <SystemStatusView active={activeView === "system-status"} config={config} />
          <SystemConfigView active={activeView === "system-config"} />
          <SystemServiceView active={activeView === "system-service"} />
          <SystemUsersView active={activeView === "system-users"} />
          <SystemToolsView active={activeView === "system-tools"} />
          <LinkageSecurityView active={activeView === "linkage-security"} />
          <LinkageAgentView active={activeView === "linkage-agent"} />
        </main>
      </div>
      <StatusBar image={config?.image} time={statusTime} />

      <AuthDialog
        open={showAuthDialog}
        onClose={() => setShowAuthDialog(false)}
        onSaved={() => setTasksRefreshKey((k) => k + 1)}
      />
      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
      <ScanDialog
        open={scanOpen}
        taskId={scanTaskId}
        defaultProduct={config?.product_name || "AegisFlow-Default-Product"}
        requiresAuth={requiresAuth}
        onClose={() => setScanOpen(false)}
        onAuthRequired={onAuthRequired}
        onScanStarted={handleScanStarted}
      />
      <LogDialog open={logOpen} scanId={logScanId} isRunning={logRunning} onClose={() => setLogOpen(false)} />
      <ReportDialog
        open={reportOpen}
        scanId={reportScanId}
        requiresAuth={requiresAuth}
        onClose={() => setReportOpen(false)}
        onAuthRequired={onAuthRequired}
      />
    </div>
  );
}

function Bootstrap() {
  const [config, setConfig] = useState<AppConfig | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [showAuth, setShowAuth] = useState(false);

  useEffect(() => {
    fetchConfig()
      .then((cfg) => {
        setConfig(cfg);
        if (cfg.requires_auth && !getApiKey()) {
          setShowAuth(true);
        }
        setReady(true);
      })
      .catch((err) => setError(err instanceof Error ? err.message : "初始化失败"));
  }, []);

  if (error) {
    return <div className="empty" style={{ padding: 24 }}>{`初始化失败: ${error}`}</div>;
  }
  if (!ready || !config) {
    return <div className="empty" style={{ padding: 24 }}>加载中…</div>;
  }

  return (
    <AppProvider initialConfig={config}>
      <AppShellWithAuthGate initialShowAuth={showAuth} />
    </AppProvider>
  );
}

function AppShellWithAuthGate({ initialShowAuth }: { initialShowAuth: boolean }) {
  const { setShowAuthDialog } = useApp();

  useEffect(() => {
    if (initialShowAuth) setShowAuthDialog(true);
  }, [initialShowAuth, setShowAuthDialog]);

  return <AppShell />;
}

export default Bootstrap;
