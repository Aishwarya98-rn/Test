import React from "react";
import { Tag } from "antd";

export function StatusTag({ status }) {
  const text = String(status || "");
  const lower = text.toLowerCase();

  let color = "default";
  if (
    lower.includes("run") ||
    lower.includes("success") ||
    lower.includes("deploy") ||
    lower === "approved" ||
    lower === "clear" ||
    lower === "ready" ||
    lower === "low" ||
    lower === "improvement"
  ) {
    color = "success";
  } else if (
    lower.includes("fail") ||
    lower === "rejected" ||
    lower === "flagged" ||
    lower === "high" ||
    lower === "regression"
  ) {
    color = "error";
  } else if (
    lower.includes("progress") ||
    lower.includes("pending") ||
    lower.includes("approval") ||
    lower === "medium" ||
    lower === "queued" ||
    lower === "processing"
  ) {
    color = "warning";
  } else if (lower === "changed" || lower === "available") {
    color = "processing";
  }

  const label = text === "Ask for approval" ? "Pending Approval" : text;
  return <Tag color={color}>{label || "N/A"}</Tag>;
}
