import { HOST_RISK_BUCKETS, RISK_COLORS, SEVERITY_WEIGHT } from "@/constants/dashboard";
import { formatDateInput } from "@/lib/format";
import type { DashboardData, ScanReport, VulnSummary } from "@/types";

export type DashboardChart = {
  setOption: (option: object, notMerge?: boolean) => void;
  resize: () => void;
  dispose: () => void;
};

export function vulnRiskScore(vulnerabilities?: VulnSummary): number {
  const v = vulnerabilities || {};
  let weighted = 0;
  let total = 0;
  for (const [sev, weight] of Object.entries(SEVERITY_WEIGHT)) {
    const count = (v as Record<string, number>)[sev] || 0;
    weighted += count * weight;
    total += count;
  }
  if (!total) return 0;
  return Math.round((weighted / total) * 10) / 10;
}

export function riskLevelFromScore(score: number): { label: string; color: string } {
  if (score <= 2) return { label: "非常安全", color: RISK_COLORS.safe };
  if (score <= 4.5) return { label: "比较安全", color: RISK_COLORS.low };
  if (score <= 7) return { label: "比较危险", color: RISK_COLORS.medium };
  return { label: "非常危险", color: RISK_COLORS.high };
}

function hostRiskBucket(maxSeverity?: string): string {
  const sev = String(maxSeverity || "info").toLowerCase();
  if (sev === "critical" || sev === "high") return "high";
  if (sev === "medium") return "medium";
  if (sev === "low") return "low";
  return "safe";
}

export function aggregateDashboardReports(
  reports: ScanReport[],
  dateTo?: string,
): DashboardData {
  let vulnTotal = 0;
  let ipTotal = 0;
  const hostBuckets: Record<string, number> = { safe: 0, low: 0, medium: 0, high: 0 };
  const dailyScores = new Map<string, number[]>();
  const dailyHostBuckets: Record<string, Record<string, number>> = {};
  const scoreSamples: number[] = [];

  for (const report of reports) {
    const summary = report.summary || {};
    const v = summary.vulnerabilities || {};
    vulnTotal += v.total || 0;
    ipTotal += summary.hosts_up ?? summary.hosts_total ?? 0;

    const score = vulnRiskScore(v);
    if (v.total) scoreSamples.push(score);

    const day = report.meta?.finished_at || report.meta?.started_at;
    const dayKey = day ? new Date(day).toISOString().slice(0, 10) : "";
    if (dayKey) {
      if (!dailyScores.has(dayKey)) dailyScores.set(dayKey, []);
      if (v.total) dailyScores.get(dayKey)!.push(score);
      if (!dailyHostBuckets[dayKey]) {
        dailyHostBuckets[dayKey] = { safe: 0, low: 0, medium: 0, high: 0 };
      }
    }

    for (const host of report.hosts || []) {
      const bucket = hostRiskBucket(host.max_severity);
      hostBuckets[bucket] = (hostBuckets[bucket] || 0) + 1;
      if (dayKey && dailyHostBuckets[dayKey]) {
        dailyHostBuckets[dayKey][bucket] = (dailyHostBuckets[dayKey][bucket] || 0) + 1;
      }
    }
  }

  let trendDates = [...dailyScores.keys()].sort();
  if (!trendDates.length) {
    const end = dateTo ? new Date(`${dateTo}T12:00:00`) : new Date();
    for (let i = 6; i >= 0; i -= 1) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      trendDates.push(formatDateInput(d));
    }
  }
  const trendScores = trendDates.map((date) => {
    const scores = dailyScores.get(date) || [];
    if (!scores.length) return 0;
    const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
    return Math.round(avg * 10) / 10;
  });

  const riskScore = scoreSamples.length
    ? Math.round((scoreSamples.reduce((a, b) => a + b, 0) / scoreSamples.length) * 10) / 10
    : 0;

  return {
    vulnTotal,
    ipTotal,
    riskScore,
    hostBuckets,
    trendDates,
    trendScores,
    dailyHostBuckets,
  };
}

export function renderDashboardCharts(
  charts: Record<string, DashboardChart | undefined>,
  data: DashboardData,
): void {
  const gauge = charts["chart-risk-gauge"];
  const trend = charts["chart-risk-trend"];
  const pie = charts["chart-host-pie"];
  const stack = charts["chart-risk-stack"];
  if (!gauge || !trend || !pie || !stack) return;

  const level = riskLevelFromScore(data.riskScore);

  gauge.setOption(
    {
      series: [
        {
          type: "gauge",
          startAngle: 200,
          endAngle: -20,
          min: 0,
          max: 10,
          splitNumber: 5,
          radius: "88%",
          center: ["50%", "58%"],
          axisLine: {
            lineStyle: {
              width: 14,
              color: [
                [0.25, RISK_COLORS.safe],
                [0.5, RISK_COLORS.low],
                [0.7, RISK_COLORS.medium],
                [1, RISK_COLORS.high],
              ],
            },
          },
          pointer: { width: 5, length: "58%" },
          axisTick: { show: false },
          splitLine: { length: 10, lineStyle: { color: "#ddd" } },
          axisLabel: { distance: 18, fontSize: 11, color: "#666" },
          detail: {
            formatter: `{value}分\n${level.label}`,
            fontSize: 18,
            fontWeight: 700,
            color: level.color,
            offsetCenter: [0, "28%"],
            lineHeight: 24,
          },
          data: [{ value: data.riskScore }],
        },
      ],
    },
    true,
  );

  trend.setOption(
    {
      tooltip: { trigger: "axis" },
      grid: { left: 44, right: 16, top: 24, bottom: 28 },
      xAxis: {
        type: "category",
        data: data.trendDates,
        boundaryGap: false,
        axisLabel: { fontSize: 11, color: "#666" },
      },
      yAxis: {
        type: "value",
        min: 0,
        max: 10,
        splitNumber: 5,
        axisLabel: { fontSize: 11, color: "#666" },
      },
      series: [
        {
          name: "风险值",
          type: "line",
          smooth: true,
          symbol: "circle",
          symbolSize: 6,
          lineStyle: { width: 2, color: "#1677ff" },
          itemStyle: { color: "#1677ff" },
          areaStyle: { color: "rgba(22, 119, 255, 0.12)" },
          data: data.trendScores,
        },
      ],
    },
    true,
  );

  pie.setOption(
    {
      tooltip: { trigger: "item", formatter: "{b}: {c} ({d}%)" },
      legend: {
        bottom: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: "#666" },
      },
      color: [RISK_COLORS.safe, RISK_COLORS.low, RISK_COLORS.medium, RISK_COLORS.high],
      series: [
        {
          type: "pie",
          radius: ["42%", "68%"],
          center: ["50%", "46%"],
          label: { fontSize: 11 },
          data: HOST_RISK_BUCKETS.map((bucket) => ({
            name: bucket.label,
            value: data.hostBuckets[bucket.key] || 0,
          })),
        },
      ],
    },
    true,
  );

  stack.setOption(
    {
      tooltip: { trigger: "axis", axisPointer: { type: "shadow" } },
      legend: {
        bottom: 0,
        itemWidth: 10,
        itemHeight: 10,
        textStyle: { fontSize: 11, color: "#666" },
      },
      grid: { left: 44, right: 16, top: 24, bottom: 40 },
      xAxis: {
        type: "category",
        data: data.trendDates,
        axisLabel: { fontSize: 11, color: "#666" },
      },
      yAxis: {
        type: "value",
        minInterval: 1,
        axisLabel: { fontSize: 11, color: "#666" },
      },
      color: [RISK_COLORS.safe, RISK_COLORS.low, RISK_COLORS.medium, RISK_COLORS.high],
      series: HOST_RISK_BUCKETS.map((bucket) => ({
        name: bucket.label,
        type: "bar",
        stack: "risk",
        barMaxWidth: 28,
        emphasis: { focus: "series" },
        data: data.trendDates.map((date) => data.dailyHostBuckets[date]?.[bucket.key] || 0),
      })),
    },
    true,
  );
}

export function scanInDateRange(
  scan: { finished_at?: string; created_at?: string },
  start: Date | null,
  end: Date | null,
): boolean {
  const ts = scan.finished_at || scan.created_at;
  if (!ts) return false;
  const date = new Date(ts);
  if (Number.isNaN(date.getTime())) return false;
  if (start && date < start) return false;
  if (end && date > end) return false;
  return true;
}
