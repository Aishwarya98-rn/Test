import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Select, Space, Spin, Typography, message } from "antd";
import { getPromptForApproval, promptApproval } from "@/api/apiService";

const { Text } = Typography;
const { TextArea } = Input;

export function NotifyApprovalModal({ open, notifyDetails, onClose, onMarkedRead }) {
  const { message: notifMessage } = notifyDetails || {};

  const templateMatch = notifMessage?.match(/template:\s*([^,]+)/i);
  const ownerMatch = notifMessage?.match(/prompt_user_id:\s*(\d+)/i);
  const adminMatch = notifMessage?.match(/user_adm:\s*(\d+)/i);

  const finalMessage = templateMatch ? templateMatch[1].trim() : "";
  const promptOwnerId = ownerMatch ? parseInt(ownerMatch[1], 10) : null;
  const promptUserAdm = adminMatch ? parseInt(adminMatch[1], 10) : null;

  const [approval, setApproval] = useState("");
  const [rejectionMsg, setRejectionMsg] = useState("");
  const [promptText, setPromptText] = useState("");
  const [promptLoading, setPromptLoading] = useState(true);
  const [promptError, setPromptError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (!finalMessage || promptOwnerId === null || promptUserAdm === null) {
      setPromptError("Unable to identify the prompt approval request.");
      setPromptLoading(false);
      return;
    }

    setPromptLoading(true);
    getPromptForApproval({
      user_id: parseInt(localStorage.getItem("userid"), 10),
      prompt_owner_id: promptOwnerId,
      user_adm: promptUserAdm,
      template_name: finalMessage,
    })
      .then((res) => {
        setPromptText(res.data.prompt || "");
        setPromptError("");
      })
      .catch(() => {
        setPromptError("Unable to load the prompt for review.");
      })
      .finally(() => setPromptLoading(false));
  }, [open, finalMessage, promptOwnerId, promptUserAdm]);

  const handleSubmit = async () => {
    if (!approval) {
      message.warning("Please select an approval status.");
      return;
    }
    if (approval === "Rejected" && !rejectionMsg.trim()) {
      message.warning("Please select reason for Rejection!");
      return;
    }

    const payload = {
      user_id: parseInt(localStorage.getItem("userid"), 10),
      prompt_user_id: promptOwnerId,
      approval_status: approval,
      prompt_template_name: finalMessage,
      user_adm: promptUserAdm,
      token: localStorage.getItem("token"),
    };
    if (approval === "Rejected") {
      payload.message = rejectionMsg;
    }

    setSubmitting(true);
    try {
      const res = await promptApproval(payload);
      message.success(res.data?.message || "Prompt approval updated.");
      onMarkedRead?.();
      onClose?.();
    } catch (err) {
      message.error(`Error Occured ${err?.message || ""}`);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      title="Notification for Approval"
      onCancel={onClose}
      width={720}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleSubmit}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>
            Template: {finalMessage}
          </Text>
          <Text type="secondary" style={{ display: "block", marginBottom: 8 }}>
            Prompt for Review
          </Text>
          {promptLoading ? (
            <Spin />
          ) : promptError ? (
            <Text type="danger">{promptError}</Text>
          ) : (
            <TextArea value={promptText} readOnly rows={8} />
          )}
        </div>

        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div>
            <Text strong style={{ display: "block", marginBottom: 6 }}>
              Approval <span style={{ color: "#EF4444" }}>*</span>
            </Text>
            <Select
              style={{ width: "100%" }}
              placeholder="--- Select Status ---"
              value={approval || undefined}
              onChange={(val) => setApproval(val)}
              options={[
                { value: "Rejected", label: "Rejected" },
                { value: "Approved", label: "Approved" },
              ]}
            />
          </div>

          {approval === "Rejected" && (
            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                Reason For Rejection
              </Text>
              <TextArea
                rows={4}
                placeholder="Reason For Rejection"
                value={rejectionMsg}
                onChange={(e) => setRejectionMsg(e.target.value)}
              />
            </div>
          )}
        </Space>
      </div>
    </Modal>
  );
}
