import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Select, Typography, message } from "antd";
import { useNavigate } from "@/utils/navigation";
import { getRoles, saveUser } from "@/api/apiService";

const { Text } = Typography;

export function CreateUserModal({ open, onClose }) {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [roledata, setRoledata] = useState([]);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    getRoles()
      .then((res) => {
        if (res.data?.message === "No data found") return;
        const raw = Array.isArray(res.data) ? res.data : [];
        const seen = new Set();
        const unique = [];
        raw.forEach((obj) => {
          const name = String(Array.isArray(obj) ? obj[0] : obj || "").trim();
          const key = name.toLowerCase();
          if (name && !seen.has(key)) {
            seen.add(key);
            unique.push(Array.isArray(obj) ? [name, ...obj.slice(1)] : obj);
          }
        });
        setRoledata(unique);
      })
      .catch(() => {});
  }, [open]);

  const validateEmail = (val) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(val).toLowerCase());
  const validatePhone = (val) => /^\d{10}$/.test(String(val));

  const handleSubmit = async () => {
    const validationErrors = {};
    if (!username) validationErrors.username = "Username is required.";
    if (!email) validationErrors.email = "Email is required.";
    else if (!validateEmail(email)) validationErrors.email = "Please enter a valid email address.";
    if (!phone) validationErrors.phone = "Phone number is required.";
    else if (!validatePhone(phone)) validationErrors.phone = "Please enter a valid 10-digit phone number.";
    if (!role || role === "Select") validationErrors.role = "Role is required.";

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    const myRole = role.split(",");
    const data = {
      username,
      email,
      phone,
      roles: {
        id: myRole[1],
        rolename: myRole[0],
      },
    };

    setSubmitting(true);
    try {
      const res = await saveUser(data, localStorage.getItem("token"));
      message.success("New User Created");
      localStorage.setItem("resetToken", res.data.resetToken);
      localStorage.setItem("resetuseremail", email);
      setTimeout(() => {
        onClose();
        navigate("/reset-password");
      }, 1500);
    } catch {
      message.error("Error Occured, User not Created");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setUsername("");
    setPhone("");
    setEmail("");
    setRole("");
    setErrors({});
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Create New User"
      width={620}
      footer={[
        <Button key="reset" onClick={handleReset}>
          Reset
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleSubmit}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>
            Role <span style={{ color: "#EF4444" }}>*</span>
          </Text>
          <Select
            style={{ width: "100%" }}
            placeholder="Select"
            value={role || undefined}
            onChange={(val) => setRole(val)}
            options={roledata.map((obj) => ({
              value: `${obj[0]},${obj[1]}`,
              label: obj[0],
            }))}
          />
          {errors.role && <Text type="danger" style={{ fontSize: 12 }}>{errors.role}</Text>}
        </div>

        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>
            Username <span style={{ color: "#EF4444" }}>*</span>
          </Text>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} />
          {errors.username && <Text type="danger" style={{ fontSize: 12 }}>{errors.username}</Text>}
        </div>

        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>
            Email <span style={{ color: "#EF4444" }}>*</span>
          </Text>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} />
          {errors.email && <Text type="danger" style={{ fontSize: 12 }}>{errors.email}</Text>}
        </div>

        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>
            Phone <span style={{ color: "#EF4444" }}>*</span>
          </Text>
          <Input type="number" value={phone} onChange={(e) => setPhone(e.target.value)} />
          {errors.phone && <Text type="danger" style={{ fontSize: 12 }}>{errors.phone}</Text>}
        </div>
      </div>
    </Modal>
  );
}
