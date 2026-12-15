import React, { useEffect, useState } from "react";
import { Button, Modal, Select, Typography, message } from "antd";
import { getAdmins, storePrompt } from "@/api/apiService";

const { Text } = Typography;

export function ApprovalModal({
  open,
  onClose,
  templateName,
  prompt,
  formData,
  setButtonClicked,
  setUpdateNotification,
}) {
  const [adminData, setAdminData] = useState([]);
  const [approvalId, setApprovalId] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    getAdmins()
      .then((res) => setAdminData(Array.isArray(res.data) ? res.data : []))
      .catch(() => {});
  }, [open]);

  const handleSubmit = async () => {
    if (templateName === "") {
      message.warning("Template Name Required!");
      return;
    }
    setButtonClicked?.("Ask for approval");
    const data = {
      template_name: templateName,
      prompt,
      user_id: localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null,
      fields: formData,
      admin_id: parseInt(approvalId, 10),
      token: localStorage.getItem("token"),
      status: "Ask for approval",
    };

    setSubmitting(true);
    try {
      const res = await storePrompt(data);
      message.success(res.data?.message || "Sent for approval.");
      setUpdateNotification?.();
      onClose();
    } catch (err) {
      message.error(`Error Occured, prompt not Created ${err?.message || ""}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Select Approver"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleSubmit}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ marginTop: 12 }}>
        <Text strong style={{ display: "block", marginBottom: 8 }}>
          Approver <span style={{ color: "#EF4444" }}>*</span>
        </Text>
        <Select
          style={{ width: "100%" }}
          placeholder="--- Select Approver ---"
          value={approvalId || undefined}
          onChange={(val) => setApprovalId(val)}
          options={adminData.map((obj) => ({
            value: String(obj.userid),
            label: obj.username,
          }))}
        />
      </div>
    </Modal>
  );
}
