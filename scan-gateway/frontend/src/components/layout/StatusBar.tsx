interface StatusBarProps {
  image?: string;
  time: string;
}

export function StatusBar({ image, time }: StatusBarProps) {
  return (
    <footer className="statusbar">
      <span>镜像：{image || "—"}</span>
      <span className="status-sep">|</span>
      <span>{time}</span>
    </footer>
  );
}
