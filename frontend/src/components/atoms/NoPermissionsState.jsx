import React from "react";
import { Result } from "antd";

export function NoPermissionsState({
  message = "No Permissions, Please contact the Administrator",
}) {
  return (
    <div style={{ padding: "48px 16px", display: "flex", justifyContent: "center" }}>
      <Result status="403" title="Access Restricted" subTitle={message} />
    </div>
  );
}
