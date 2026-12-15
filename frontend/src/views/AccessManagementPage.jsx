import { useEffect, useState } from "react";
import { useLocation, useNavigate } from "@/utils/navigation";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  Alert,
  Button,
  Card,
  Col,
  DatePicker,
  Empty,
  Input,
  Popconfirm,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  DeleteOutlined,
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  SearchOutlined,
  TeamOutlined,
  UserAddOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { RoleBadge } from "../components/molecules/RoleBadge";
import { CreateUserModal } from "../components/organisms/CreateUserModal";
import { UpdateUserModal } from "../components/organisms/UpdateUserModal";
import { AddRoleModal } from "../components/organisms/AddRoleModal";
import { useTabPermission } from "../utils/permissions";
import { deleteUser, getUsers, searchUser } from "../api/apiService";
import { API_ENDPOINTS } from "../api/endpoints";

const { Text } = Typography;

// Preserved static defaults from original llmopsv5/pages/security-and-compliance.js
export const DEFAULT_ROLES_PRESERVED = ["Admin", "User", "Guest"];

export const DEFAULT_PERMISSIONS_PRESERVED = {
  User: {
    "Model Optimization": {
      "Optimization Techniques": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
      "LLM Fine-tune": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
      "RAG Pipeline": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
      Chat: {
        read: true,
        create: true,
        update: false,
        delete: false,
        execute: true,
      },
    },
    "Prompt Engineering": {
      "Prompt Template": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
      "Create Template": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
    },
  },
  Guest: {
    "Model Optimization": {
      "Optimization Techniques": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: false,
      },
      "LLM Fine-tune": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: false,
      },
      "RAG Pipeline": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: false,
      },
      Chat: {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: true,
      },
    },
    "Prompt Engineering": {
      "Prompt Template": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: false,
      },
      "Create Template": {
        read: true,
        create: false,
        update: false,
        delete: false,
        execute: false,
      },
    },
  },
};

export default function AccessManagementPage({ user_id }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(5, user_id);

  const [activeTab, setActiveTab] = useState("user");
  const [usersData, setUsersData] = useState([]);
  const [searchInput, setSearchInput] = useState("");
  const [userLoading, setUserLoading] = useState(false);

  const [createUserOpen, setCreateUserOpen] = useState(false);
  const [updateUserOpen, setUpdateUserOpen] = useState(false);
  const [updateUserId, setUpdateUserId] = useState("");
  const [addRoleOpen, setAddRoleOpen] = useState(false);
  const [roles, setRoles] = useState(DEFAULT_ROLES_PRESERVED);

  // Reports tab state
  const [reportType, setReportType] = useState("");
  const [fromDate, setFromDate] = useState(null);
  const [toDate, setToDate] = useState(null);
  const [reportRows, setReportRows] = useState([]);
  const [reportLabels, setReportLabels] = useState([]);
  const [reportLoading, setReportLoading] = useState(false);
  const [reportError, setReportError] = useState("");
  const [reportSubmitted, setReportSubmitted] = useState(false);

  useEffect(() => {
    try {
      const qs = location.search?.replace(/^\?/, "").split("+").join(" ");
      if (qs === "Compliance Report") {
        setActiveTab("reports");
      } else {
        setActiveTab("user");
      }
    } catch {
      setActiveTab("user");
    }
  }, [location.search]);

  const fetchAllUsers = () => {
    setUserLoading(true);
    getUsers()
      .then((res) => {
        setUsersData(Array.isArray(res.data) ? res.data : []);
      })
      .catch((e) => {
        message.error(
          String(e?.message || "").includes("403")
            ? "No enough permissions for user!"
            : e?.message || "Failed to load users"
        );
      })
      .finally(() => setUserLoading(false));
  };

  useEffect(() => {
    fetchAllUsers();
  }, []);

  const handleSearchUser = () => {
    if (!searchInput.trim()) {
      fetchAllUsers();
      return;
    }
    setUserLoading(true);
    searchUser(searchInput.trim())
      .then((res) => {
        setUsersData(Array.isArray(res.data) ? res.data : []);
      })
      .catch((e) => {
        message.error(e?.message || "User search failed");
      })
      .finally(() => setUserLoading(false));
  };

  const handleDeleteUser = (email) => {
    deleteUser(email)
      .then(() => {
        message.success("User Deleted Successfully!");
        fetchAllUsers();
      })
      .catch(() => {
        message.error("Failed to Delete User");
      });
  };

  const handleGenerateReport = () => {
    if (!fromDate || !toDate || !reportType) {
      message.warning("Please select Report Type, From date, and To date.");
      return;
    }
    if (fromDate.isAfter(toDate, "day")) {
      message.warning("From date cannot be after To date.");
      return;
    }
    setReportLoading(true);
    setReportError("");
    setReportSubmitted(true);
    const storedUserId = localStorage.getItem("userid");
    axios
      .post(API_ENDPOINTS.REPORT, {
        date1: fromDate.format("YYYY-MM-DD"),
        date2: toDate.format("YYYY-MM-DD"),
        type: reportType,
        user_id: storedUserId ? parseInt(storedUserId, 10) : null,
      })
      .then((res) => {
        const rows = Array.isArray(res.data?.report) ? res.data.report : [];
        const labels = Array.isArray(res.data?.labels) ? res.data.labels : [];
        setReportRows(rows);
        setReportLabels(labels);
        if (rows.length === 0) {
          message.info(
            res.data?.message || "No records found for the selected report criteria."
          );
        }
      })
      .catch((err) => {
        setReportRows([]);
        setReportLabels([]);
        const errMsg =
          err?.response?.data?.error ||
          err?.response?.data?.message ||
          err?.message ||
          "Failed to generate report";
        setReportError(errMsg);
        message.error(errMsg);
      })
      .finally(() => setReportLoading(false));
  };

  const handleDownloadReport = () => {
    if (!reportLabels.length || !reportRows.length) return;
    const formatted = reportRows.map((row) => {
      const obj = {};
      reportLabels.forEach((label, idx) => {
        obj[label] = Array.isArray(row) ? row[idx] : row?.[label];
      });
      return obj;
    });
    const workSheet = XLSX.utils.json_to_sheet(formatted);
    const workBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workBook, workSheet, "Report");
    const stamp = new Date()
      .toLocaleString("en-GB", {
        day: "2-digit",
        month: "2-digit",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
      })
      .replace(/[^a-zA-Z0-9_]/g, "");
    XLSX.writeFile(workBook, `Report${stamp}.xlsx`);
  };

  const heroTabs = [];
  if (hasPage("user management")) {
    heroTabs.push({ key: "user", label: "User Management" });
  }
  if (hasPage("prompt approval")) {
    heroTabs.push({ key: "rbac", label: "RBAC" });
  }
  if (hasPage("Compliance Report")) {
    heroTabs.push({ key: "reports", label: "Reports" });
  }

  const userColumns = [
    {
      title: "Sl No.",
      key: "slno",
      width: 75,
      render: (_, __, idx) => idx + 1,
    },
    {
      title: "User Name",
      dataIndex: "username",
      key: "username",
      render: (val) => <Text strong>{val}</Text>,
    },
    {
      title: "User Id",
      dataIndex: "userid",
      key: "userid",
    },
    {
      title: "Role",
      dataIndex: "rolename",
      key: "rolename",
      render: (role) => <RoleBadge role={role} />,
    },
    {
      title: "Email",
      dataIndex: "email",
      key: "email",
    },
    {
      title: "Action",
      key: "action",
      width: 140,
      render: (_, record) => (
        <Space>
          <Button
            size="small"
            icon={<EditOutlined />}
            onClick={() => {
              setUpdateUserId(record.username);
              setUpdateUserOpen(true);
            }}
          />
          <Popconfirm
            title="Delete this user?"
            description={`Remove user ${record.username}?`}
            onConfirm={() => handleDeleteUser(record.email)}
          >
            <Button size="small" danger icon={<DeleteOutlined />} />
          </Popconfirm>
        </Space>
      ),
    },
  ];

  const reportColumns = reportLabels.map((label, idx) => ({
    title: label,
    key: `rep_${idx}`,
    render: (_, row) => (Array.isArray(row) ? row[idx] : row?.[label]) ?? "-",
  }));

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  const forbiddenUser = activeTab === "user" && !hasPage("user management");
  const forbiddenReport = activeTab === "reports" && !hasPage("Compliance Report");

  return (
    <div>
      <PageHeroBanner
        title="Access Management"
        subtitle="Manage platform users, role assignments, RBAC policies, and compliance reports"
        tabs={heroTabs}
        activeKey={activeTab}
        onTabChange={(key) => {
          if (key === "rbac") {
            navigate("/RBAC");
            return;
          }
          setActiveTab(key);
        }}
      />

      {forbiddenUser || forbiddenReport ? (
        <NoPermissionsState />
      ) : activeTab === "user" ? (
        <Card
          title="User Management"
          extra={
            <Space wrap>
              <Button icon={<TeamOutlined />} onClick={fetchAllUsers}>
                Get All Users
              </Button>
              <Button
                type="primary"
                icon={<UserAddOutlined />}
                onClick={() => setCreateUserOpen(true)}
              >
                New User
              </Button>
              <Button icon={<PlusOutlined />} onClick={() => setAddRoleOpen(true)}>
                New Role
              </Button>
            </Space>
          }
        >
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <Space.Compact style={{ maxWidth: 460, width: "100%" }}>
              <Input
                placeholder="Search by Username..."
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                onPressEnter={handleSearchUser}
                allowClear
              />
              <Button
                type="primary"
                icon={<SearchOutlined />}
                onClick={handleSearchUser}
              >
                Search
              </Button>
            </Space.Compact>

            <Table
              rowKey={(r, i) => `${r.userid || r.username}-${i}`}
              columns={userColumns}
              dataSource={usersData}
              loading={userLoading}
              pagination={{ pageSize: 10, showSizeChanger: true }}
            />
          </Space>
        </Card>
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card title="Compliance Reports">
            <Row gutter={[16, 16]} align="bottom">
              <Col xs={24} md={8}>
                <Text strong style={{ display: "block", marginBottom: 6 }}>
                  Report Type
                </Text>
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select Report Type"
                  value={reportType || undefined}
                  onChange={setReportType}
                  options={[
                    { value: "Quantization report", label: "Optimization report" },
                    { value: "Rag report", label: "RAG report" },
                    { value: "Pruning report", label: "Pruning report" },
                  ]}
                />
              </Col>
              <Col xs={24} md={6}>
                <Text strong style={{ display: "block", marginBottom: 6 }}>
                  From
                </Text>
                <DatePicker
                  style={{ width: "100%" }}
                  value={fromDate}
                  onChange={setFromDate}
                />
              </Col>
              <Col xs={24} md={6}>
                <Text strong style={{ display: "block", marginBottom: 6 }}>
                  To
                </Text>
                <DatePicker
                  style={{ width: "100%" }}
                  value={toDate}
                  onChange={setToDate}
                />
              </Col>
              <Col xs={24} md={4}>
                <Button
                  type="primary"
                  block
                  loading={reportLoading}
                  onClick={handleGenerateReport}
                >
                  Submit
                </Button>
              </Col>
            </Row>
          </Card>

          <Card
            title="Report Results"
            extra={
              <Space>
                <Tag color="blue">Total Rows: {reportRows.length}</Tag>
                <Button
                  icon={<DownloadOutlined />}
                  disabled={!reportRows.length}
                  onClick={handleDownloadReport}
                >
                  Download
                </Button>
              </Space>
            }
          >
            {reportError && (
              <Alert
                type="error"
                showIcon
                style={{ marginBottom: 16 }}
                message="Report Generation Failed"
                description={reportError}
              />
            )}
            {reportRows.length === 0 ? (
              <Empty
                description={
                  reportSubmitted && !reportLoading && !reportError
                    ? "No records found for the selected criteria."
                    : "Submit a report query to inspect compliance data."
                }
              />
            ) : (
              <Table
                rowKey={(_, idx) => idx}
                columns={reportColumns}
                dataSource={reportRows}
                loading={reportLoading}
                scroll={{ x: "max-content" }}
              />
            )}
          </Card>
        </Space>
      )}

      <CreateUserModal
        open={createUserOpen}
        onClose={() => {
          setCreateUserOpen(false);
          fetchAllUsers();
        }}
      />

      <UpdateUserModal
        open={updateUserOpen}
        onClose={() => setUpdateUserOpen(false)}
        updateuserid={updateUserId}
        onUpdated={fetchAllUsers}
      />

      <AddRoleModal
        isOpen={addRoleOpen}
        onClose={() => setAddRoleOpen(false)}
        onAddRole={(newRole) => {
          if (!roles.includes(newRole)) {
            setRoles((prev) => [...prev, newRole]);
          }
          message.success("Role added successfully!");
        }}
      />
    </div>
  );
}
