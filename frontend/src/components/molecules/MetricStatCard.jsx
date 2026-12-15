import React from "react";
import { Card, Typography } from "antd";

const { Text } = Typography;

export function MetricStatCard({
  label,
  value,
  icon,
  accentColor = "#00338D",
  helper,
  highlighted = false,
  onClick,
  selected = false,
}) {
  const valueStr = value == null ? "-" : String(value);
  const valueFontSize = valueStr.length > 14 ? 17 : valueStr.length > 9 ? 20 : 24;

  return (
    <Card
      hoverable
      onClick={onClick}
      role={onClick ? "button" : undefined}
      tabIndex={onClick ? 0 : undefined}
      aria-pressed={onClick ? selected : undefined}
      onKeyDown={
        onClick
          ? (event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={{
        cursor: onClick ? "pointer" : undefined,
        outline: selected ? "3px solid #52C41A" : undefined,
        outlineOffset: selected ? 2 : undefined,
        height: "100%",
        overflow: "hidden",
        background: highlighted
          ? "linear-gradient(135deg, #0C233C 0%, #00338D 65%, #005EB8 100%)"
          : undefined,
        borderColor: highlighted ? "transparent" : undefined,
      }}
      styles={{ body: { padding: 14, overflow: "hidden" } }}
    >
      <div
        style={{
          display: "flex",
          alignItems: "flex-start",
          justifyContent: "space-between",
          gap: 12,
          minWidth: 0,
        }}
      >
        <div style={{ minWidth: 0, flex: 1 }}>
          <Text
            style={{
              fontSize: 12,
              fontWeight: 600,
              color: highlighted ? "rgba(255,255,255,0.82)" : "var(--kortex-text-muted)",
              textTransform: "uppercase",
              letterSpacing: "0.04em",
              display: "block",
              overflowWrap: "anywhere",
            }}
          >
            {label}
          </Text>
          <div
            style={{
              fontSize: valueFontSize,
              fontWeight: 700,
              marginTop: 6,
              color: highlighted ? "#FFFFFF" : accentColor,
              lineHeight: 1.25,
              maxWidth: "100%",
              overflowWrap: "anywhere",
              wordBreak: "break-word",
            }}
          >
            {valueStr}
          </div>
          {helper && (
            <div
              style={{
                fontSize: 12,
                marginTop: 6,
                color: highlighted ? "rgba(255,255,255,0.75)" : "var(--kortex-text-muted)",
                overflowWrap: "anywhere",
              }}
            >
              {helper}
            </div>
          )}
        </div>
        {icon && (
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 12,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: highlighted ? "rgba(255,255,255,0.16)" : `${accentColor}1A`,
              color: highlighted ? "#FFFFFF" : accentColor,
              fontSize: 20,
              flexShrink: 0,
            }}
          >
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}
