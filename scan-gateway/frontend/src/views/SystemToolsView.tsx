import { useCallback, useEffect, useRef, useState } from "react";
import { NETWORK_TOOLS, runNetworkTool, toolResultTitle, type NetworkToolKind } from "@/constants/system-tools";

interface SystemToolsViewProps {
  active: boolean;
}

export function SystemToolsView({ active }: SystemToolsViewProps) {
  const [tab, setTab] = useState<NetworkToolKind>("ping");
  const [targets, setTargets] = useState<Record<NetworkToolKind, string>>({
    ping: "",
    traceroute: "",
    dig: "",
    nmap: "",
    telnet: "",
    ssh: "",
    fingerprint: "",
    curl: "",
  });
  const [outputs, setOutputs] = useState<Partial<Record<NetworkToolKind, string>>>({});
  const [running, setRunning] = useState(false);
  const [autoScroll, setAutoScroll] = useState(true);
  const outputRef = useRef<HTMLPreElement>(null);

  const currentTool = NETWORK_TOOLS.find((item) => item.id === tab)!;
  const output = outputs[tab] || "";

  const runTool = useCallback(async () => {
    const target = targets[tab];
    setRunning(true);
    setOutputs((prev) => ({ ...prev, [tab]: `正在执行 ${currentTool.label}...\n` }));
    try {
      const result = await runNetworkTool(tab, target);
      setOutputs((prev) => ({ ...prev, [tab]: result }));
    } catch {
      setOutputs((prev) => ({ ...prev, [tab]: "执行失败。" }));
    } finally {
      setRunning(false);
    }
  }, [tab, targets, currentTool.label]);

  useEffect(() => {
    if (autoScroll && outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [output, autoScroll]);

  useEffect(() => {
    if (!active) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) void runTool();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, runTool]);

  return (
    <section id="view-system-tools" className={`view${active ? " active" : ""}`}>
      <div className="sys-page-shell">
        <div className="sys-tools-tabs">
          {NETWORK_TOOLS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`sys-tools-tab${tab === item.id ? " active" : ""}`}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>

        <div className="sys-tools-body">
          <div className="sys-tools-input-row">
            <input
              type="text"
              className="sys-tools-input"
              placeholder={currentTool.placeholder}
              value={targets[tab]}
              onChange={(e) => setTargets((prev) => ({ ...prev, [tab]: e.target.value }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") void runTool();
              }}
            />
            <button type="button" className="sys-tool-btn sys-tool-primary" disabled={running} onClick={() => void runTool()}>
              {currentTool.label}
            </button>
            <button
              type="button"
              className="sys-tools-help"
              title={currentTool.help}
              aria-label="帮助"
              onClick={() => alert(currentTool.help)}
            >
              ?
            </button>
          </div>

          <div className="sys-tools-result-head">
            <span className="sys-tools-result-title">&gt; {toolResultTitle(tab)}</span>
            <div className="sys-tools-result-actions">
              <button
                type="button"
                className="sys-tools-icon-btn"
                title="刷新"
                disabled={running}
                onClick={() => void runTool()}
              >
                ↻
              </button>
              <label className="checkbox-label sys-tools-scroll-label">
                <input type="checkbox" checked={autoScroll} onChange={(e) => setAutoScroll(e.target.checked)} />
                滚动
              </label>
            </div>
          </div>

          <pre ref={outputRef} className="sys-tools-output">
            {output || "（执行工具后在此显示输出）"}
          </pre>
        </div>
      </div>
    </section>
  );
}
