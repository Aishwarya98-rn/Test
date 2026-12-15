import { useState } from "react";
import { useNavigate } from "@/utils/navigation";
import { Button, Card, Form, Input, Typography, message } from "antd";
import { LockOutlined } from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { resetPassword } from "../api/apiService";

const { Text } = Typography;

export default function ResetPasswordPage() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  const resetUserEmail =
    typeof window !== "undefined" ? localStorage.getItem("resetuseremail") || "" : "";

  const handleSubmit = () => {
    if (password !== confirmPassword) {
      message.warning("Password not matching");
      return;
    }
    setIsLoading(true);
    const requestBody = {
      token: localStorage.getItem("resetToken"),
      password,
    };
    const authToken = localStorage.getItem("token");

    resetPassword(requestBody, authToken)
      .then((res) => {
        message.success(
          typeof res.data === "string" ? res.data : "Password reset successfully!"
        );
        localStorage.removeItem("resetToken");
        localStorage.removeItem("resetuseremail");
        localStorage.removeItem("token");
        setTimeout(() => {
          navigate("/login");
        }, 1200);
      })
      .catch((error) => {
        message.error(error?.response?.data || error?.message || "Failed to reset password");
      })
      .finally(() => setIsLoading(false));
  };

  return (
    <div>
      <PageHeroBanner
        title="Reset Password"
        subtitle="Complete user credential reset for your Kortex account"
      />
      <Card title="Set New Password" style={{ maxWidth: 480, margin: "0 auto" }}>
        {resetUserEmail && (
          <div style={{ marginBottom: 16 }}>
            <Text type="secondary">Account: </Text>
            <Text strong>{resetUserEmail}</Text>
          </div>
        )}
        <Form layout="vertical" onFinish={handleSubmit}>
          <Form.Item label="New Password" required>
            <Input.Password
              prefix={<LockOutlined />}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter new password"
            />
          </Form.Item>
          <Form.Item label="Confirm Password" required>
            <Input.Password
              prefix={<LockOutlined />}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Confirm new password"
            />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={isLoading}>
            Reset Password
          </Button>
        </Form>
      </Card>
    </div>
  );
}
