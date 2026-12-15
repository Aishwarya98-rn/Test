import { theme } from "antd";

export const KPMG_COLORS = {
  cobalt: "#00338D",
  cobaltHover: "#0046B8",
  mediumBlue: "#005EB8",
  royalBlue: "#1E49E2",
  cyanAccent: "#0091DA",
  deepNavy: "#0C233C",
  darkSlate: "#0F172A",
  tealAccent: "#0D9488",
  slateNeutral: "#64748B",
  success: "#059669",
  warning: "#D97706",
  error: "#DC2626",
};

export function getKortexAntdTheme(mode) {
  const isDark = mode === "dark";

  return {
    algorithm: isDark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      colorPrimary: isDark ? "#38BDF8" : KPMG_COLORS.cobalt,
      colorInfo: isDark ? "#38BDF8" : KPMG_COLORS.mediumBlue,
      colorSuccess: isDark ? "#10B981" : KPMG_COLORS.success,
      colorWarning: isDark ? "#F59E0B" : KPMG_COLORS.warning,
      colorError: isDark ? "#F87171" : KPMG_COLORS.error,
      colorLink: isDark ? "#38BDF8" : KPMG_COLORS.mediumBlue,
      borderRadius: 8,
      fontFamily:
        "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
      colorBgLayout: isDark ? "#0B1120" : "#F4F6F9",
      colorBgContainer: isDark ? "#111827" : "#FFFFFF",
      colorBgElevated: isDark ? "#1E293B" : "#FFFFFF",
      colorBorderSecondary: isDark ? "#1F2937" : "#E5E7EB",
      boxShadowSecondary: isDark
        ? "0 10px 28px rgba(0, 0, 0, 0.4)"
        : "0 4px 16px rgba(15, 23, 42, 0.06)",
    },
    components: {
      Layout: {
        siderBg: isDark ? "#0F172A" : "#F1F5F9",
        headerBg: isDark ? "#0F172A" : "#FFFFFF",
        bodyBg: isDark ? "#0B1120" : "#F4F6F9",
      },
      Menu: {
        itemBg: "transparent",
        itemColor: isDark ? "#94A3B8" : "#475569",
        itemHoverBg: isDark ? "rgba(255, 255, 255, 0.06)" : "rgba(15, 23, 42, 0.05)",
        itemHoverColor: isDark ? "#F8FAFC" : "#0F172A",
        itemSelectedBg: isDark ? "rgba(56, 189, 248, 0.14)" : "rgba(0, 51, 141, 0.08)",
        itemSelectedColor: isDark ? "#38BDF8" : KPMG_COLORS.cobalt,
        itemBorderRadius: 0,
        itemMarginInline: 0,
        itemMarginBlock: 0,
        darkItemBg: "transparent",
        darkSubMenuItemBg: "transparent",
        darkItemSelectedBg: "rgba(56, 189, 248, 0.14)",
        darkItemHoverBg: "rgba(255, 255, 255, 0.06)",
        darkItemColor: "#94A3B8",
        darkItemSelectedColor: "#38BDF8",
      },
      Card: {
        borderRadiusLG: 10,
        headerHeight: 42,
        headerFontSize: 14,
        paddingLG: 14,
      },
      Table: {
        headerBg: isDark ? "#1E293B" : "#F8FAFC",
        headerColor: isDark ? "#E2E8F0" : "#334155",
        headerSortHoverBg: isDark ? "#283548" : "#F1F5F9",
        rowHoverBg: isDark ? "rgba(56, 189, 248, 0.08)" : "#F8FAFC",
        cellPaddingBlockSM: 6,
        cellPaddingInlineSM: 10,
      },
      Tabs: {
        inkBarColor: isDark ? "#38BDF8" : KPMG_COLORS.cobalt,
        itemSelectedColor: isDark ? "#38BDF8" : KPMG_COLORS.cobalt,
        itemHoverColor: isDark ? "#7DD3FC" : KPMG_COLORS.mediumBlue,
        horizontalMargin: "0 0 12px 0",
      },
    },
  };
}
