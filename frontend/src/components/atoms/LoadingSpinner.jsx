import React from "react";
import { Spin } from "antd";

export function LoadingSpinner({ tip = "Loading...", minHeight = "60vh" }) {
  return (
    <div
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        minHeight,
        width: "100%",
      }}
    >
      <Spin size="large" tip={tip}>
        <div style={{ padding: 36 }} />
      </Spin>
    </div>
  );
}
