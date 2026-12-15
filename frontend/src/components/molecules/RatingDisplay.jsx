import React from "react";
import { Rate, Space, Typography } from "antd";

const { Text } = Typography;

export function RatingDisplay({ value = 0, showNumeric = true, size = "small" }) {
  const num = Number.isFinite(Number(value)) ? Math.max(0, Math.min(5, Number(value))) : 0;

  return (
    <Space size={8} align="center">
      <Rate
        disabled
        allowHalf
        value={Math.round(num * 2) / 2}
        style={{ fontSize: size === "small" ? 14 : 18 }}
      />
      {showNumeric && (
        <Text strong style={{ fontSize: size === "small" ? 13 : 15 }}>
          {num > 0 ? num.toFixed(1) : "Not rated"}
        </Text>
      )}
    </Space>
  );
}
