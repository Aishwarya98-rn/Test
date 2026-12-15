import React, { useEffect, useState } from "react";
import { Alert, Button, Card, Form, Input, Modal, Space, Typography } from "antd";
import { LockOutlined, MailOutlined } from "@ant-design/icons";
import { doForceLogin, doLogin } from "@/api/apiService";
import { ThemeToggleSwitch } from "@/components/atoms/ThemeToggleSwitch";

const { Text } = Typography;

export function LoginPage() {
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState({ email: "", password: "" });
  const [showModal, setShowModal] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    localStorage.removeItem("token");
    localStorage.removeItem("username");
  }, []);

  const handleSubmit = () => {
    setLoading(true);
    setErrorMessage("");
    doLogin(data)
      .then((res) => {
        localStorage.setItem("token", res.data.jwtToken);
        localStorage.setItem("username", res.data.username);
        localStorage.setItem("refreshToken", res.data.refreshToken);
        setLoading(false);
        window.location.assign("/dashboard");
      })
      .catch((error) => {
        setLoading(false);
        if (error.response && error.response.status === 409) {
          setShowModal(true);
        } else {
          setErrorMessage("Email address or password is incorrect");
        }
      });
  };

  const handleForceLogin = () => {
    setLoading(true);
    doForceLogin(data)
      .then((res) => {
        localStorage.setItem("token", res.data.jwtToken);
        localStorage.setItem("username", res.data.username);
        localStorage.setItem("refreshToken", res.data.refreshToken);
        setLoading(false);
        window.location.assign("/dashboard");
      })
      .catch(() => {
        setLoading(false);
        setErrorMessage("Email address or password is incorrect");
      });
    setShowModal(false);
  };

  return (
    <div
      style={{
        minHeight: "100vh",
        width: "100%",
        backgroundImage: "url(/bg-image.jpg)",
        backgroundSize: "cover",
        backgroundPosition: "center",
        position: "relative",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        padding: 24,
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <ThemeToggleSwitch />
        <img src="/kpmglogo.png" alt="KPMG" style={{ height: 90, objectFit: "contain" }} />
      </div>

      <div style={{ display: "flex", justifyContent: "flex-start", paddingLeft: "4vw" }}>
        <Card
          style={{
            width: 390,
            maxWidth: "100%",
            borderRadius: 20,
            boxShadow: "0 20px 48px rgba(0, 0, 0, 0.3)",
            border: "2px solid rgba(0, 51, 141, 0.2)",
          }}
          styles={{ body: { padding: "28px 32px" } }}
        >
          <div style={{ textAlign: "center", marginBottom: 16 }}>
            <img src="/kortexmoto.png" alt="Kortex" style={{ height: 120, objectFit: "contain", margin: "0 auto" }} />
          </div>

          {errorMessage && (
            <Alert type="error" message={errorMessage} showIcon style={{ marginBottom: 16 }} />
          )}

          <Form layout="vertical" onFinish={handleSubmit}>
            <Form.Item label="Email" required>
              <Input
                prefix={<MailOutlined />}
                type="email"
                name="email"
                value={data.email}
                onChange={(e) => setData((prev) => ({ ...prev, email: e.target.value }))}
                placeholder="Enter your email"
                size="large"
                required
              />
            </Form.Item>

            <Form.Item label="Password" required>
              <Input.Password
                prefix={<LockOutlined />}
                name="password"
                value={data.password}
                onChange={(e) => setData((prev) => ({ ...prev, password: e.target.value }))}
                placeholder="Enter your password"
                size="large"
                required
              />
            </Form.Item>

            <Space style={{ width: "100%", marginTop: 8 }} size={12}>
              <Button
                type="primary"
                htmlType="submit"
                loading={loading}
                size="large"
                style={{ flex: 1, minWidth: 130 }}
              >
                Login
              </Button>
              <Button
                type="primary"
                ghost
                size="large"
                style={{ flex: 1, minWidth: 130 }}
              >
                SSO
              </Button>
            </Space>

            <div style={{ textAlign: "center", marginTop: 14 }}>
              <Text type="secondary" style={{ fontSize: 12 }}>
                Forgot Password?
              </Text>
            </div>
          </Form>
        </Card>
      </div>

      <Modal
        open={showModal}
        title="Warning"
        onCancel={() => setShowModal(false)}
        footer={[
          <Button key="cancel" onClick={() => setShowModal(false)}>
            Cancel
          </Button>,
          <Button key="proceed" type="primary" onClick={handleForceLogin}>
            Proceed
          </Button>,
        ]}
      >
        <Text>By logging in, you will log out from any other devices or sessions.</Text>
      </Modal>

      <div style={{ textAlign: "center" }}>
        <Text style={{ color: "#FFFFFF", fontSize: 12 }}>
          © 2026 KPMG, an Indian Partnership and a member firm of the KPMG network of independent member firms
          affiliated with KPMG International Cooperative (“KPMG International”), a Swiss entity. All rights reserved.
        </Text>
      </div>
    </div>
  );
}
