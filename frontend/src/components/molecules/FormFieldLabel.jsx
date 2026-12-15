import React from "react";
import { Space, Typography } from "antd";
import { InfoTooltipIcon } from "@/components/atoms/InfoTooltipIcon";

const { Text } = Typography;

export function FormFieldLabel({ label, required = false, tooltip, helper }) {
  return (
    <div style={{ marginBottom: 6 }}>
      <Space size={6} align="center">
        <Text strong style={{ fontSize: 13 }}>
          {label}
          {required && <span style={{ color: "#EF4444", marginLeft: 3 }}>*</span>}
        </Text>
        {tooltip && <InfoTooltipIcon message={tooltip} />}
      </Space>
      {helper && (
        <div style={{ fontSize: 11, fontStyle: "italic", color: "var(--kortex-text-muted)" }}>
          {helper}
        </div>
      )}
    </div>
  );
}
