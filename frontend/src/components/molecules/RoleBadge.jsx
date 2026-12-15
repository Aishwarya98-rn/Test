import React from "react";
import { Tag } from "antd";

export const ROLE_LABELS = {
 hr: "HR",
 administration: "Business Administration",
 it: "IT",
 operations: "Operations",
 procurement: "Procurement",
  data_scientist: "Data Scientist",
  developer: "Developer",
  finance: "Finance",
  devops_engineer: "DevOps Engineer",
  general: "General",
  review_required: "Needs Review",
};

const ROLE_TAG_COLORS = {
  data_scientist: "purple",
  developer: "blue",
  finance: "green",
  devops_engineer: "orange",
  general: "default",
  review_required: "red",
};

export function roleKey(role) {
  return String(role || "")
    .trim()
    .toLowerCase()
    .replaceAll(" ", "_")
    .replaceAll("-", "_");
}

export function RoleBadge({ role }) {
  const key = roleKey(role);
  return <Tag color={ROLE_TAG_COLORS[key] || "default"}>{ROLE_LABELS[key] || role}</Tag>;
}
