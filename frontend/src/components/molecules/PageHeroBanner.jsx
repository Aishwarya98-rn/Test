import React from "react";
import { Space, Tag, Typography } from "antd";
import { useLocation, useNavigate } from "@/utils/navigation";
import { useKortexTheme } from "@/theme/ThemeContext";

const { Title, Text } = Typography;

const SEMANTIC_PROFILES = {
  management: { label: "Model Registry", accent: "#00338D", tagColor: "blue" },
  monitoring: { label: "Observability", accent: "#0284C7", tagColor: "cyan" },
  optimization: { label: "AI Studio", accent: "#0D9488", tagColor: "geekblue" },
  prompts: { label: "Prompts", accent: "#4F46E5", tagColor: "purple" },
  security: { label: "Security", accent: "#059669", tagColor: "green" },
  deployment: { label: "Cloud Ops", accent: "#005EB8", tagColor: "blue" },
  governance: { label: "Governance", accent: "#475569", tagColor: "default" },
  data: { label: "Data & Experiments", accent: "#0284C7", tagColor: "cyan" },
};

function resolveSemanticProfile(variant, title, pathname) {
  if (variant && SEMANTIC_PROFILES[variant]) return SEMANTIC_PROFILES[variant];
  const text = `${title || ""} ${pathname || ""}`.toLowerCase();

  if (text.includes("security") && !text.includes("compliance")) return SEMANTIC_PROFILES.security;
  if (
    text.includes("monitoring") ||
    text.includes("observability") ||
    text.includes("fairness") ||
    text.includes("finops") ||
    text.includes("dashboard")
  ) {
    return SEMANTIC_PROFILES.monitoring;
  }
  if (text.includes("prompt") || text.includes("template")) return SEMANTIC_PROFILES.prompts;
  if (text.includes("deploy") || text.includes("sizing")) return SEMANTIC_PROFILES.deployment;
  if (
    text.includes("optimization") ||
    text.includes("rag") ||
    text.includes("fine-tune") ||
    text.includes("chat") ||
    text.includes("search") ||
    text.includes("q&a")
  ) {
    return SEMANTIC_PROFILES.optimization;
  }
  if (text.includes("data") || text.includes("experiment") || text.includes("version")) {
    return SEMANTIC_PROFILES.data;
  }
  if (
    text.includes("access") ||
    text.includes("rbac") ||
    text.includes("audit") ||
    text.includes("user") ||
    text.includes("profile") ||
    text.includes("password")
  ) {
    return SEMANTIC_PROFILES.governance;
  }
  return SEMANTIC_PROFILES.management;
}

export function PageHeroBanner({
  title,
  subtitle,
  variant,
  tabs = [],
  activeKey,
  onTabChange,
}) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const { isDark } = useKortexTheme();

  const profile = resolveSemanticProfile(variant, title, pathname);
  const accentColor = isDark && profile.accent === "#00338D" ? "#38BDF8" : profile.accent;

  return (
    <div
      className="kortex-page-header"
      style={{ borderLeft: `3px solid ${accentColor}` }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
        }}
      >
        <div style={{ minWidth: 0 }}>
          <Space size={8} align="center" wrap>
            <Title level={4} style={{ margin: 0, fontSize: 18, lineHeight: 1.25 }}>
              {title}
            </Title>
            <Tag color={profile.tagColor} style={{ marginInlineEnd: 0, fontSize: 11 }}>
              {profile.label}
            </Tag>
          </Space>
          {subtitle && (
            <Text
              type="secondary"
              style={{ display: "block", fontSize: 12.5, marginTop: 2 }}
            >
              {subtitle}
            </Text>
          )}
        </div>

        {tabs.length > 0 && (
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              gap: 4,
              background: isDark ? "#0B1120" : "#F1F5F9",
              padding: 3,
              borderRadius: 8,
              border: "1px solid var(--kortex-border)",
            }}
          >
            {tabs.map((tab) => {
              const isActive = tab.key === activeKey;
              const isAllowed = tab.allowed !== false;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => {
                    if (onTabChange) {
                      onTabChange(tab.key, tab);
                    } else if (tab.path) {
                      navigate(tab.path);
                    }
                  }}
                  style={{
                    height: 30,
                    padding: "0 12px",
                    border: "none",
                    borderRadius: 6,
                    cursor: isActive ? "default" : "pointer",
                    fontWeight: isActive ? 600 : 500,
                    fontSize: 12.5,
                    transition: "all 0.16s ease",
                    background: isActive
                      ? isDark
                        ? "#1E293B"
                        : "#FFFFFF"
                      : "transparent",
                    color: !isAllowed
                      ? isDark
                        ? "#475569"
                        : "#94A3B8"
                      : isActive
                        ? isDark
                          ? "#38BDF8"
                          : "#00338D"
                        : isDark
                          ? "#CBD5E1"
                          : "#475569",
                    boxShadow: isActive ? "0 1px 3px rgba(15, 23, 42, 0.08)" : "none",
                  }}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
