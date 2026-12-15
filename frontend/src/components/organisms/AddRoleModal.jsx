import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Typography, message } from "antd";
import { createRole, getRoles } from "@/api/apiService";

const { Text } = Typography;

export function AddRoleModal({ isOpen, onClose, onAddRole }) {
  const [newRole, setNewRole] = useState("");
  const [roledata, setRoledata] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    getRoles()
      .then((res) => {
        if (res.data?.message === "No data found") return;
        const names = (Array.isArray(res.data) ? res.data : []).map((item) => item[0]);
        setRoledata(names);
      })
      .catch(() => {});
  }, [isOpen]);

  const handleSubmit = async () => {
    const trimmed = newRole.trim();
    if (!trimmed) {
      message.warning("Role Name cannot be empty");
      return;
    }
    if (roledata.includes(trimmed)) {
      message.warning("Role already exists");
      return;
    }
    setSubmitting(true);
    try {
      await createRole(trimmed);
      onAddRole?.(trimmed);
      setNewRole("");
      onClose();
    } catch (error) {
      message.error(error?.message || "Failed to create role");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={isOpen}
      onCancel={onClose}
      title="Add New Role"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleSubmit}>
          Add Role
        </Button>,
      ]}
    >
      <div style={{ marginTop: 12 }}>
        <Text strong style={{ display: "block", marginBottom: 6 }}>Role Name</Text>
        <Input
          value={newRole}
          onChange={(e) => setNewRole(e.target.value)}
          placeholder="Enter role name"
          onPressEnter={handleSubmit}
        />
      </div>
    </Modal>
  );
}
