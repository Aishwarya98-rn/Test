import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Select, Typography, message } from "antd";
import { editUser, getRoles, searchUser } from "@/api/apiService";

const { Text } = Typography;

export function UpdateUserModal({ open, onClose, updateuserid, onUpdated }) {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [prevData, setPrevData] = useState(null);
  const [roledata, setRoledata] = useState([]);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open || !updateuserid) return;
    searchUser(updateuserid)
      .then((res) => {
        const responseData = res.data?.length > 0 ? res.data[0] : {};
        setUsername(responseData.username || "");
        setRole(responseData.roleid || "");
        setEmail(responseData.email || "");
        setPhone(responseData.phone || "");
        setPrevData(responseData);
      })
      .catch((e) => message.error(e?.message || "Failed to load user details"));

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
  }, [open, updateuserid]);

  const handleUpdate = async () => {
    if (!prevData) return;
    if (role === "Select" || role === "") {
      message.warning("Please make a valid selection");
      return;
    }

    const update = {
      user_id: parseInt(localStorage.getItem("userid"), 10),
      previous_details: {
        roleid: prevData.roleid,
        email: prevData.email,
        username: prevData.username,
        phone: prevData.phone,
      },
      updated_details: {},
    };
    if (email !== prevData.email) update.updated_details.email = email;
    if (phone !== prevData.phone) update.updated_details.phone = phone;
    if (role !== prevData.roleid) update.updated_details.roleid = parseInt(role, 10);
    if (username !== prevData.username) update.updated_details.username = username;

    setSubmitting(true);
    try {
      const res = await editUser(update);
      message.success(res.data?.message || "User updated.");
      onUpdated?.();
      onClose();
    } catch (err) {
      message.error(err?.message || "Failed to update user");
    } finally {
      setSubmitting(false);
    }
  };

  const handleReset = () => {
    setUsername("");
    setRole("");
    setEmail("");
    setPhone("");
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Update User"
      width={620}
      footer={[
        <Button key="reset" onClick={handleReset}>
          Reset
        </Button>,
        <Button key="submit" type="primary" loading={submitting} onClick={handleUpdate}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Role</Text>
          <Select
            style={{ width: "100%" }}
            value={role || undefined}
            onChange={(val) => setRole(val)}
            options={roledata.map((obj) => ({
              value: obj[1],
              label: obj[0],
            }))}
          />
        </div>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Username</Text>
          <Input value={username} onChange={(e) => setUsername(e.target.value)} />
        </div>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Email</Text>
          <Input value={email} onChange={(e) => setEmail(e.target.value)} />
        </div>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Phone</Text>
          <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
      </div>
    </Modal>
  );
}
