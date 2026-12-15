import { useState } from "react";
import { Button, Card, Checkbox, Col, Input, Row, Space, Table } from "antd";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { FormFieldLabel } from "../components/molecules/FormFieldLabel";

const LEGACY_DELETE_USERS = [
  {
    slno: "1",
    role: "Admin",
    name: "Karthik",
    id: "141276",
    email: "karthik@kpmg.com",
    by: "Karthik",
    on: "13-02-2024 21:03:18",
  },
  {
    slno: "2",
    role: "Analyst",
    by: "Karthik",
    name: "Anirban",
    id: "141277",
    email: "anirban@kpmg.com",
    on: "13-02-2024 21:03:18",
  },
  {
    slno: "3",
    role: "Admin",
    by: "Karthik",
    name: "Abhishek",
    id: "141278",
    email: "abhishek@kpmg.com",
    on: "13-02-2024 21:03:18",
  },
];

const LEGACY_SEARCH_USERS = [
  {
    slno: "1",
    role: "Admin",
    name: "Karthik",
    id: "141276",
    email: "karthik@kpmg.com",
    by: "Vinay",
    on: "13-02-2024 21:03:18",
  },
  {
    slno: "2",
    role: "Analyst",
    by: "Karthik",
    name: "Anirban",
    id: "141277",
    email: "anirban@kpmg.com",
    on: "13-02-2024 21:03:18",
  },
  {
    slno: "3",
    role: "Admin",
    by: "Karthik",
    name: "Abhishek",
    id: "141278",
    email: "abhishek@kpmg.com",
    on: "13-02-2024 21:03:18",
  },
];

export function CreateUserPage() {
  return (
    <div>
      <PageHeroBanner title="Create User" subtitle="Legacy standalone user creation screen" />
      <Card title="New User Details">
        <Row gutter={[16, 16]}>
          <Col xs={24} md={12}>
            <FormFieldLabel label="First Name" />
            <Input />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Password" />
            <Input.Password />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Last Name" />
            <Input />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Re-Confirm Password" />
            <Input.Password />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="User Name" />
            <Input />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Email Address" />
            <Input />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Roles" />
            <Input />
          </Col>
          <Col xs={24} md={12}>
            <FormFieldLabel label="Phone Number" />
            <Input />
          </Col>
        </Row>
        <Space style={{ marginTop: 20 }}>
          <Button type="primary">Create User</Button>
          <Button>Reset</Button>
        </Space>
      </Card>
    </div>
  );
}

export function DeleteUserPage() {
  const [selectedIds, setSelectedIds] = useState([]);

  const columns = [
    {
      title: "",
      key: "select",
      width: 50,
      render: (_, row) => (
        <Checkbox
          checked={selectedIds.includes(row.id)}
          onChange={(e) =>
            setSelectedIds((prev) =>
              e.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
            )
          }
        />
      ),
    },
    { title: "Sl No.", dataIndex: "slno", key: "slno" },
    { title: "User Name", dataIndex: "name", key: "name" },
    { title: "User Id", dataIndex: "id", key: "id" },
    { title: "Role", dataIndex: "role", key: "role" },
    { title: "Email", dataIndex: "email", key: "email" },
    { title: "Created By", dataIndex: "by", key: "by" },
    { title: "Created On", dataIndex: "on", key: "on" },
  ];

  return (
    <div>
      <PageHeroBanner title="Delete User" subtitle="Legacy user removal directory" />
      <Card>
        <Space wrap style={{ marginBottom: 16 }}>
          <Input placeholder="search by User Id or User Name" style={{ width: 280 }} />
          <Button type="primary">Search User</Button>
          <Button danger>Delete User</Button>
        </Space>
        <Table rowKey="id" columns={columns} dataSource={LEGACY_DELETE_USERS} pagination={false} />
      </Card>
    </div>
  );
}

export function SearchUserPage() {
  const columns = [
    { title: "Sl No.", dataIndex: "slno", key: "slno" },
    { title: "User Name", dataIndex: "name", key: "name" },
    { title: "User Id", dataIndex: "id", key: "id" },
    { title: "Role", dataIndex: "role", key: "role" },
    { title: "Email", dataIndex: "email", key: "email" },
    { title: "Created By", dataIndex: "by", key: "by" },
    { title: "Created On", dataIndex: "on", key: "on" },
  ];

  return (
    <div>
      <PageHeroBanner title="Search User" subtitle="Legacy user directory lookup" />
      <Card>
        <Space direction="vertical" size="middle" style={{ width: "100%", marginBottom: 16 }}>
          <Space wrap>
            <Input placeholder="search by User Id or User Name" style={{ width: 280 }} />
            <Button type="primary">Search User</Button>
          </Space>
          <Space wrap>
            <Input
              placeholder="search by Roles or LastName or FirstName"
              style={{ width: 280 }}
            />
            <Button type="primary">Advanced Search</Button>
          </Space>
        </Space>
        <Table rowKey="id" columns={columns} dataSource={LEGACY_SEARCH_USERS} pagination={false} />
      </Card>
    </div>
  );
}

export function UpdateUserPage() {
  return (
    <div>
      <PageHeroBanner title="Update User" subtitle="Legacy standalone user editor" />
      <Card style={{ maxWidth: 520 }}>
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div>
            <FormFieldLabel label="First Name" />
            <Input disabled />
          </div>
          <div>
            <FormFieldLabel label="Last Name" />
            <Input disabled />
          </div>
          <div>
            <FormFieldLabel label="Roles" />
            <Input />
          </div>
          <div>
            <FormFieldLabel label="Email Address" />
            <Input />
          </div>
          <div>
            <FormFieldLabel label="Phone Number" />
            <Input />
          </div>
          <Button type="primary">Update User</Button>
        </Space>
      </Card>
    </div>
  );
}
