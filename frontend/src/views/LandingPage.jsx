import React from "react";
import { Card, Typography } from "antd";
import { CloudServerOutlined, RobotOutlined } from "@ant-design/icons";
import { useNavigate } from "@/utils/navigation";
import { KortexLogo } from "@/components/atoms/KortexLogo";
import { ThemeToggleSwitch } from "@/components/atoms/ThemeToggleSwitch";

const { Title, Text } = Typography;

export function LandingPage() {
  const navigate = useNavigate();

  return (
    <div
      style={{
        minHeight: "100vh",
        display: "flex",
        flexDirection: "column",
        padding: 24,
        background:
          "radial-gradient(circle at top right, rgba(0, 145, 218, 0.16), transparent 45%), var(--kortex-bg)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <KortexLogo variant="header" height={36} />
        <ThemeToggleSwitch />
      </div>

      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          gap: 32,
        }}
      >
        <div style={{ textAlign: "center" }}>
          <Title level={2} style={{ margin: 0, color: "var(--kpmg-cobalt)" }}>
            Welcome to Kortex
          </Title>
          <Text type="secondary">Select your AI Operations Workspace</Text>
        </div>

        <div style={{ display: "flex", gap: 28, flexWrap: "wrap", justifyContent: "center" }}>
          <Card
            hoverable
            onClick={() => window.location.assign("https://10.117.4.16:3001/login")}
            style={{
              width: 240,
              height: 240,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #00338D 0%, #005EB8 100%)",
              border: "none",
              borderRadius: 18,
              boxShadow: "0 16px 36px rgba(0, 51, 141, 0.25)",
            }}
            styles={{ body: { textAlign: "center", color: "#FFFFFF" } }}
          >
            <CloudServerOutlined style={{ fontSize: 44, marginBottom: 14, color: "#FFFFFF" }} />
            <Title level={2} style={{ color: "#FFFFFF", margin: 0 }}>
              MLOPS
            </Title>
          </Card>

          <Card
            hoverable
            onClick={() => navigate("/login")}
            style={{
              width: 240,
              height: 240,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              background: "linear-gradient(135deg, #00338D 0%, #1E49E2 100%)",
              border: "none",
              borderRadius: 18,
              boxShadow: "0 16px 36px rgba(30, 73, 226, 0.25)",
            }}
            styles={{ body: { textAlign: "center", color: "#FFFFFF" } }}
          >
            <RobotOutlined style={{ fontSize: 44, marginBottom: 14, color: "#FFFFFF" }} />
            <Title level={2} style={{ color: "#FFFFFF", margin: 0 }}>
              LLMOPS
            </Title>
          </Card>
        </div>
      </div>
    </div>
  );
}
