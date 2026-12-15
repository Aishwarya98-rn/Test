export function getSemanticChartPalette(isDark) {
  return {
    baseline: isDark ? "#94A3B8" : "#64748B",
    baselineSoft: isDark ? "rgba(148, 163, 184, 0.35)" : "rgba(100, 116, 139, 0.25)",
    current: isDark ? "#38BDF8" : "#005EB8",
    currentSoft: isDark ? "rgba(56, 189, 248, 0.35)" : "rgba(0, 94, 184, 0.28)",
    positive: isDark ? "#10B981" : "#059669",
    info: isDark ? "#38BDF8" : "#0284C7",
    warning: isDark ? "#F59E0B" : "#D97706",
    danger: isDark ? "#F87171" : "#DC2626",
    neutral: isDark ? "#64748B" : "#475569",
    environments: {
      Development: isDark ? "#94A3B8" : "#64748B",
      UAT: isDark ? "#38BDF8" : "#0284C7",
      Production: isDark ? "#10B981" : "#00338D",
    },
    series: isDark
      ? ["#38BDF8", "#10B981", "#818CF8", "#F59E0B", "#94A3B8", "#60A5FA"]
      : ["#00338D", "#0284C7", "#0D9488", "#4F46E5", "#D97706", "#64748B"],
    maturity: isDark
      ? ["#10B981", "#38BDF8", "#6366F1", "#64748B"]
      : ["#00338D", "#0284C7", "#0D9488", "#64748B"],
    axisText: isDark ? "#CBD5E1" : "#334155",
    gridLine: isDark ? "rgba(148, 163, 184, 0.14)" : "rgba(15, 23, 42, 0.08)",
    tooltipBg: isDark ? "#0F172A" : "#FFFFFF",
    tooltipBorder: isDark ? "#334155" : "#CBD5E1",
    tooltipText: isDark ? "#F1F5F9" : "#0F172A",
  };
}
