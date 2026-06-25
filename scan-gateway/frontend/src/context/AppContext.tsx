import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { AppConfig, ViewId } from "@/types";

interface AppContextValue {
  config: AppConfig | null;
  setConfig: (config: AppConfig) => void;
  activeView: ViewId;
  setActiveView: (view: ViewId) => void;
  requiresAuth: boolean;
  showAuthDialog: boolean;
  setShowAuthDialog: (open: boolean) => void;
  onAuthRequired: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({
  children,
  initialConfig,
}: {
  children: ReactNode;
  initialConfig: AppConfig | null;
}) {
  const [config, setConfig] = useState<AppConfig | null>(initialConfig);
  const [activeView, setActiveView] = useState<ViewId>("new-task");
  const [showAuthDialog, setShowAuthDialog] = useState(false);

  const value = useMemo<AppContextValue>(
    () => ({
      config,
      setConfig,
      activeView,
      setActiveView,
      requiresAuth: !!config?.requires_auth,
      showAuthDialog,
      setShowAuthDialog,
      onAuthRequired: () => {
        setShowAuthDialog(true);
      },
    }),
    [config, activeView, showAuthDialog],
  );

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error("useApp must be used within AppProvider");
  return ctx;
}
