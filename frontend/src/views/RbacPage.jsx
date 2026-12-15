import { useEffect, useState } from "react";
import { useNavigate } from "@/utils/navigation";
import {
  Button,
  Card,
  Checkbox,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { EditOutlined, ReloadOutlined, SaveOutlined } from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { RoleBadge } from "../components/molecules/RoleBadge";
import { useTabPermission } from "../utils/permissions";
import { editPermissions, getPermission, getRoles } from "../api/apiService";

const { Text } = Typography;

const DEFAULT_ROLES = [
  "Admin",
  "Data Scientist",
  "DevOps Engineer",
  "Product Manager",
  "Viewer",
];

const STATIC_PERMISSION_REFERENCE = [
  { key: "1", category: "Admin Access", description: "Create, read, update, delete users." },
  {
    key: "2",
    category: "Model Optimization",
    description: "Create, read, update, delete optimized models.",
  },
  {
    key: "3",
    category: "Deployment",
    description: "Deploy models to various cloud environments; view deployment status and logs.",
  },
  {
    key: "4",
    category: "Dashboard Access",
    description: "View model summaries, recently deployed models, and metrics.",
  },
  {
    key: "5",
    category: "Feedback Submission",
    description: "Submit feedback on deployed models.",
  },
];

export default function RbacPage({ user_id }) {
  const navigate = useNavigate();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(5, user_id);

  const [roles, setRoles] = useState([]);
  const [selectedRole, setSelectedRole] = useState("Admin");
  const [permissions, setPermissions] = useState({});
  const [isEditing, setIsEditing] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const fetchPermissionsForRole = (role) => {
    setIsLoading(true);
    getPermission(role)
      .then((res) => {
        setPermissions(res.data?.[role] || {});
      })
      .catch((error) => {
        message.error(error?.message || "Failed to load permissions");
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    setSelectedRole("Admin");
    getRoles()
      .then((res) => {
        const raw = Array.isArray(res.data) ? res.data : [];
        const seen = new Set();
        const uniqueRoles = [];
        raw.forEach((r) => {
          const roleName = String(Array.isArray(r) ? r[0] : r || "").trim();
          const key = roleName.toLowerCase();
          if (roleName && !seen.has(key)) {
            seen.add(key);
            uniqueRoles.push(Array.isArray(r) ? [roleName, ...r.slice(1)] : roleName);
          }
        });
        setRoles(uniqueRoles);
        fetchPermissionsForRole("Admin");
      })
      .catch((error) => {
        message.error(
          String(error?.message || "").includes("403")
            ? "No enough permissions for user!"
            : error?.message || "Failed to fetch roles"
        );
      });
  }, []);

  const handleRoleChange = (role) => {
    setSelectedRole(role);
    setIsEditing(false);
    fetchPermissionsForRole(role);
  };

  const handlePermissionToggle = (categoryKey, actionKey) => {
    if (!isEditing) return;
    setPermissions((prev) => ({
      ...prev,
      [categoryKey]: {
        ...(prev[categoryKey] || {}),
        [actionKey]: !prev[categoryKey]?.[actionKey],
      },
    }));
  };

  const handleEditOrSubmit = () => {
    if (DEFAULT_ROLES.includes(selectedRole)) {
      message.warning(`Default role "${selectedRole}" cannot be modified.`);
      return;
    }

    if (!isEditing) {
      setIsEditing(true);
      return;
    }

    const newPermissions = Object.keys(permissions).map((key) => ({
      [key]: permissions[key],
    }));
    const newPermissionsArray = newPermissions
      .map((item) => {
        const key = Object.keys(item)[0];
        return key !== "User Management" ? { permission: key, actions: item[key] } : "";
      })
      .filter((v, idx, arr) => idx < arr.length - 1);

    const payload = {
      user_id: parseInt(localStorage.getItem("userid"), 10),
      role: selectedRole,
      permissions: newPermissionsArray,
    };

    editPermissions(payload)
      .then((res) => {
        message.success(res.data?.message || "Permissions updated successfully!");
        setIsEditing(false);
      })
      .catch((error) => {
        setIsEditing(false);
        message.error(error?.message || "Failed to update permissions");
      });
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

  const permissionEntries = Object.entries(permissions || {});
  const actionColumnsSet = new Set();
  permissionEntries.forEach(([, val]) => {
    if (val && typeof val === "object") {
      Object.keys(val).forEach((k) => actionColumnsSet.add(k));
    }
  });
  const actionColumns = Array.from(actionColumnsSet);

  const matrixRows = permissionEntries.map(([permName, actions]) => ({
    key: permName,
    permission: permName,
    ...(actions && typeof actions === "object" ? actions : {}),
  }));

  const matrixColumns = [
    {
      title: "Module / Permission",
      dataIndex: "permission",
      key: "permission",
      render: (val) => <Text strong>{val}</Text>,
    },
    ...actionColumns.map((act) => ({
      title: act.toUpperCase(),
      key: act,
      align: "center",
      render: (_, record) =>
        record[act] !== undefined ? (
          <Checkbox
            checked={Boolean(record[act])}
            disabled={!isEditing || DEFAULT_ROLES.includes(selectedRole)}
            onChange={() => handlePermissionToggle(record.permission, act)}
          />
        ) : (
          <Text type="secondary">—</Text>
        ),
    })),
  ];

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  return (
    <div>
      <PageHeroBanner
        title="Access Management — RBAC"
        subtitle="Inspect and configure role-based access control permissions"
        tabs={heroTabs}
        activeKey="rbac"
        onTabChange={(key) => {
          if (key === "user") navigate("/security-and-compliance");
          if (key === "reports") navigate("/security-and-compliance?Compliance+Report");
        }}
      />

      {!hasPage("prompt approval") || tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card
            title="Role Permissions Matrix"
            extra={
              <Space wrap>
                <Select
                  style={{ width: 220 }}
                  value={selectedRole}
                  onChange={handleRoleChange}
                  options={roles.map((r) => {
                    const roleName = Array.isArray(r) ? r[0] : r;
                    return { value: roleName, label: roleName };
                  })}
                />
                <RoleBadge role={selectedRole} />
                {DEFAULT_ROLES.includes(selectedRole) && (
                  <Tag color="default">Default (Read-only)</Tag>
                )}
                <Button
                  icon={<ReloadOutlined />}
                  onClick={() => fetchPermissionsForRole(selectedRole)}
                  loading={isLoading}
                />
                <Button
                  type="primary"
                  icon={isEditing ? <SaveOutlined /> : <EditOutlined />}
                  onClick={handleEditOrSubmit}
                >
                  {isEditing ? "Submit" : "Edit"}
                </Button>
              </Space>
            }
          >
            <Table
              rowKey="key"
              columns={matrixColumns}
              dataSource={matrixRows}
              loading={isLoading}
              pagination={false}
            />
          </Card>

          <Card title="Permission Categories Reference">
            <Table
              rowKey="key"
              pagination={false}
              dataSource={STATIC_PERMISSION_REFERENCE}
              columns={[
                {
                  title: "Permission Category",
                  dataIndex: "category",
                  key: "category",
                  render: (v) => <Text strong>{v}</Text>,
                },
                {
                  title: "Description",
                  dataIndex: "description",
                  key: "description",
                },
              ]}
            />
          </Card>
        </Space>
      )}
    </div>
  );
}
