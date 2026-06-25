interface TopbarProps {
  onApiKey: () => void;
  onAbout: () => void;
  onLogout: () => void;
}

export function Topbar({ onApiKey, onAbout, onLogout }: TopbarProps) {
  return (
    <header className="topbar">
      <div className="topbar-left">
        <div className="brand-logo">AF</div>
        <span className="brand-name">AegisFlow</span>
      </div>
      <div className="topbar-right">
        <span className="topbar-item">
          您好，<strong>admin</strong>
        </span>
        <span className="topbar-divider">|</span>
        <button type="button" className="topbar-link" onClick={onApiKey}>
          API 密钥
        </button>
        <span className="topbar-divider">|</span>
        <button type="button" className="topbar-link" onClick={onAbout}>
          关于
        </button>
        <span className="topbar-divider">|</span>
        <button type="button" className="topbar-link" onClick={onLogout}>
          退出
        </button>
      </div>
    </header>
  );
}
