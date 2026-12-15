import { useEffect, useState } from "react";
import { Button, Card, Col, Input, Row, Select, Space } from "antd";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { FormFieldLabel } from "../components/molecules/FormFieldLabel";
import { getRoles, searchUser } from "../api/apiService";

export default function UpdateProfilePage() {
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [roles, setRoles] = useState([]);

  useEffect(() => {
    const storedUsername = localStorage.getItem("username");
    if (storedUsername) {
      searchUser(storedUsername)
        .then((res) => {
          const record = Array.isArray(res.data) && res.data.length > 0 ? res.data[0] : {};
          setUsername(record.username || storedUsername);
          setRole(record.roleid || record.rolename || "");
          setEmail(record.email || "");
          setPhone(record.phone || "");
        })
        .catch(() => {});
    }

    getRoles()
      .then((res) => {
        if (Array.isArray(res.data)) {
          const seen = new Set();
          const unique = [];
          res.data.forEach((r) => {
            const name = String(Array.isArray(r) ? r[0] : r || "").trim();
            const key = name.toLowerCase();
            if (name && !seen.has(key)) {
              seen.add(key);
              unique.push(Array.isArray(r) ? [name, ...r.slice(1)] : r);
            }
          });
          setRoles(unique);
        }
      })
      .catch(() => {});
  }, []);

  return (
    <div>
      <PageHeroBanner
        title="Profile"
        subtitle="Inspect account identity, assigned role, and contact details"
      />

      <Card title="User Profile" style={{ maxWidth: 680 }}>
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Role" />
            <Select
              style={{ width: "100%" }}
              disabled
              value={role || undefined}
              options={roles.map((r) => ({
                value: Array.isArray(r) ? r[1] ?? r[0] : r,
                label: Array.isArray(r) ? r[0] : r,
              }))}
            />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Username" />
            <Input disabled value={username} />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Email" />
            <Input disabled value={email} />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Phone" />
            <Input disabled value={phone} />
          </Col>
        </Row>

        <Space style={{ marginTop: 24 }}>
          <Button type="primary" disabled>
            Submit
          </Button>
          <Button disabled>Reset</Button>
        </Space>
      </Card>
    </div>
  );
}
