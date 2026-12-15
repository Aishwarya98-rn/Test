import React from "react";
import { Tooltip } from "antd";
import { InfoCircleOutlined } from "@ant-design/icons";

export function InfoTooltipIcon({ message }) {
  if (!message) return null;
  return (
    <Tooltip title={<span style={{ whiteSpace: "pre-line" }}>{message}</span>}>
      <InfoCircleOutlined style={{ color: "var(--kpmg-medium)", cursor: "pointer" }} />
    </Tooltip>
  );
}
