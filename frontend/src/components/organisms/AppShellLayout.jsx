import React, { useEffect, useMemo, useState } from "react";
import {
  Avatar,
  Badge,
  Button,
  Drawer,
  Dropdown,
  Layout,
  List,
  Menu,
  Popover,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  AuditOutlined,
  BellOutlined,
  CloudServerOutlined,
  DashboardOutlined,
  DatabaseOutlined,
  DollarOutlined,
  EditOutlined,
  ExperimentOutlined,
  FileSearchOutlined,
  LockOutlined,
  LogoutOutlined,
  MenuUnfoldOutlined,
  RobotOutlined,
  SafetyCertificateOutlined,
  ShopOutlined,
  ThunderboltOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { useLocation, useNavigate } from "@/utils/navigation";
import { Tooltip } from "antd";
import {
  doLogout,
  getCurrentUser,
  getNotifications,
  getPermissionMappings,
  updateNotifications,
} from "@/api/apiService";
import { SIDEBAR_NAV_ITEMS } from "@/utils/permissions";
import { KortexLogo } from "@/components/atoms/KortexLogo";
import { ThemeToggleSwitch } from "@/components/atoms/ThemeToggleSwitch";
import { TokenRefresher } from "@/components/organisms/TokenRefresher";
import { NotifyApprovalModal } from "@/components/organisms/NotifyApprovalModal";
import { useKortexTheme } from "@/theme/ThemeContext";

const { Header, Sider, Content } = Layout;
const { Text } = Typography;

const NAV_ICONS = {
  dashboard: <DashboardOutlined />,
  management: <DatabaseOutlined />,
  optimization: <ThunderboltOutlined />,
  qa: <FileSearchOutlined />,
  prompt: <RobotOutlined />,
  aisecurity: <SafetyCertificateOutlined />,
  deployment: <CloudServerOutlined />,
  access: <LockOutlined />,
  marketplace: <ShopOutlined />,
  sizing: <ExperimentOutlined />,
  finops: <DollarOutlined />,
  audit: <AuditOutlined />,
};

export function AppShellLayout({ children, showChrome = true }) {
  const navigate = useNavigate();
  const location = useLocation();
  const { isDark } = useKortexTheme();

  const [mobileOpen, setMobileOpen] = useState(false);
  const [username, setUsername] = useState("");
  const [role, setRole] = useState("");
  const [userId, setUserId] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [navPermissions, setNavPermissions] = useState([]);
  const [notifyModalOpen, setNotifyModalOpen] = useState(false);
  const [notifyDetails, setNotifyDetails] = useState({ message: "", userid: "", id: "", type: "" });

  const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;

  const fetchNotifications = (id) => {
    const activeToken = localStorage.getItem("token");
    if (!id || !activeToken) return;
    getNotifications(id, activeToken)
      .then((res) => {
        setNotifications(
  Array.isArray(res.data)
    ? [...res.data].sort((a, b) => Number(b.id) - Number(a.id))
    : []
);
      })
      .catch(() => {});
  };

  useEffect(() => {
    if (!showChrome) return;
    const activeToken = localStorage.getItem("token");
    if (!activeToken) {
      localStorage.removeItem("token");
      localStorage.removeItem("username");
      window.location.assign("/login");
      return;
    }

    getCurrentUser(activeToken)
      .then((res) => {
        const data = res.data || {};
        setUsername(data.username || "");
        setRole(data.authorities?.[0]?.authority || "");
        setUserId(data.userid);
        localStorage.setItem("userid", data.userid);
        localStorage.setItem("username", data.username);
        fetchNotifications(data.userid);
      })
      .catch(() => {
        localStorage.removeItem("username");
      });
  }, [showChrome, token]);

  useEffect(() => {
    if (!showChrome) return undefined;
    const interval = setInterval(() => {
      const id = parseInt(localStorage.getItem("userid"), 10);
      if (id) fetchNotifications(id);
    }, 15000);
    return () => clearInterval(interval);
  }, [showChrome]);

  useEffect(() => {
    if (!showChrome || !userId) return;
    getPermissionMappings(userId)
      .then((res) => {
        const nav = res.data?.navigation || [];
        setNavPermissions(nav);
        localStorage.setItem("sidebar", JSON.stringify(nav));
      })
      .catch(() => {
        const stored = localStorage.getItem("sidebar");
        if (stored) {
          try {
            setNavPermissions(JSON.parse(stored));
          } catch {
            // ignore
          }
        }
      });
  }, [showChrome, userId]);

  const handleLogout = () => {
    const activeToken = localStorage.getItem("token");
    try {
      doLogout(activeToken).catch(() => {});
    } catch {
      // ignore
    }
    localStorage.removeItem("token");
    localStorage.removeItem("username");
    localStorage.removeItem("userid");
    localStorage.removeItem("refreshToken");
    localStorage.removeItem("sidebar");
    window.location.assign("/login");
  };

  const markNotificationRead = (id) => {
    updateNotifications(id, localStorage.getItem("token"))
      .then(() => {
        setNotifications((prev) => prev.filter((item) => item.id !== id));
      })
      .catch(() => {});
  };

  const handleNotificationClick = (notif) => {
    if (notif.type === "Prompt Approval Request") {
      setNotifyDetails({
        id: notif.id,
        userid: notif.userId,
        type: notif.type,
        message: notif.message,
      });
      setNotifyModalOpen(true);
      return;
    }
    markNotificationRead(notif.id);
  };

  const selectedMenuKey = useMemo(() => {
    const matched = SIDEBAR_NAV_ITEMS.find((item) =>
      item.paths.includes(location.pathname)
    );
    return matched ? matched.currentPathname : "";
  }, [location.pathname]);

  const menuItems = useMemo(() => {
    return SIDEBAR_NAV_ITEMS.map((item) => {
      const hasAccess =
        navPermissions.length === 0 ||
        navPermissions.some(
          (perm) => perm.navigation === (item.permissionName || item.name)
        );
      return {
        key: item.currentPathname,
        icon: NAV_ICONS[item.iconKey],
        label: item.name,
        disabled: !hasAccess,
        onClick: () => {
          if (hasAccess) {
            navigate(item.currentPathname);
            setMobileOpen(false);
          }
        },
      };
    });
  }, [navPermissions, navigate]);

  const capitalize = (str) =>
    str ? str.charAt(0).toUpperCase() + str.slice(1).toLowerCase() : "Guest";

  const profileMenuItems = [
    {
      key: "user-info",
      disabled: true,
      label: (
        <div style={{ padding: "4px 0" }}>
          <Text strong style={{ display: "block" }}>{username || "Guest"}</Text>
          <Tag color="blue" style={{ marginTop: 4 }}>{role || "User"}</Tag>
        </div>
      ),
    },
    { type: "divider" },
    {
      key: "update-profile",
      icon: <EditOutlined />,
      label: "Update Profile",
      onClick: () => navigate("/update-profile"),
    },
    {
      key: "reset-password",
      icon: <LockOutlined />,
      label: "Reset Password",
      onClick: () => navigate("/reset-password"),
    },
    { type: "divider" },
    {
      key: "logout",
      icon: <LogoutOutlined />,
      danger: true,
      label: "Logout",
      onClick: handleLogout,
    },
  ];

  const notificationContent = (
    <div style={{ width: 300, maxHeight: 320, overflowY: "auto" }}>
      {notifications.length === 0 ? (
        <Text type="secondary" style={{ fontSize: 12 }}>No unread notifications</Text>
      ) : (
        <List
          size="small"
          dataSource={notifications}
          renderItem={(notif) => (
            <List.Item
              onClick={() => handleNotificationClick(notif)}
              style={{
                cursor: "pointer",
                padding: "8px 10px",
                borderRadius: 6,
                fontWeight: notif.read ? 400 : 600,
              }}
            >
              <Text style={{ fontSize: 12.5 }}>{notif.message}</Text>
            </List.Item>
          )}
        />
      )}
    </div>
  );

  if (!showChrome) {
    return (
      <>
        <TokenRefresher />
        {children}
      </>
    );
  }

  return (
    <Layout style={{ minHeight: "100vh" }}>
      <TokenRefresher />
      <NotifyApprovalModal
        open={notifyModalOpen}
        notifyDetails={notifyDetails}
        onClose={() => setNotifyModalOpen(false)}
        onMarkedRead={() => markNotificationRead(notifyDetails.id)}
      />

      <Sider
        collapsed
        width={56}
        collapsedWidth={56}
        trigger={null}
        style={{
          position: "sticky",
          top: 0,
          height: "100vh",
          zIndex: 30,
        }}
        className="kortex-desktop-sider"
      >
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            height: "100%",
            justifyContent: "space-between",
          }}
        >
          <div style={{ flex: 1, overflowY: "auto", overflowX: "hidden" }}>
            <Tooltip title="Kortex Home" placement="right">
              <div
                onClick={() => navigate("/dashboard")}
                style={{
                  height: 46,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  borderBottom: "1px solid var(--kortex-border)",
                }}
              >
                <KortexLogo variant="sidebar" height={24} />
              </div>
            </Tooltip>

            <Menu
              theme={isDark ? "dark" : "light"}
              mode="inline"
              selectedKeys={selectedMenuKey ? [selectedMenuKey] : []}
              items={menuItems}
              className="kortex-sidebar-menu"
              style={{ borderRight: 0, padding: "4px 0" }}
            />
          </div>

          <div
            style={{
              borderTop: "1px solid var(--kortex-border)",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              padding: "4px 0",
            }}
          >
            <Popover
              content={notificationContent}
              title="Notifications"
              trigger="click"
              placement="rightBottom"
            >
              <Tooltip title="Notifications" placement="right">
                <Button
                  type="text"
                  className="kortex-rail-btn"
                  aria-label="Notifications"
                  icon={
                    <Badge count={notifications.length} size="small" offset={[4, -2]}>
                      <BellOutlined style={{ fontSize: 16 }} />
                    </Badge>
                  }
                />
              </Tooltip>
            </Popover>

            <ThemeToggleSwitch compact placement="right" />

            <Dropdown
              menu={{ items: profileMenuItems }}
              trigger={["click"]}
              placement="rightBottom"
            >
              <Tooltip
                title={`${capitalize(username)}${role ? ` (${role})` : ""}`}
                placement="right"
              >
                <Button
                  type="text"
                  className="kortex-rail-btn"
                  aria-label="Profile"
                  icon={
                    <Avatar
                      size={24}
                      icon={<UserOutlined />}
                      style={{
                        backgroundColor: isDark ? "#1E293B" : "#00338D",
                        fontSize: 13,
                      }}
                    />
                  }
                />
              </Tooltip>
            </Dropdown>

            <Tooltip title="Logout" placement="right">
              <Button
                type="text"
                danger
                className="kortex-rail-btn"
                icon={<LogoutOutlined />}
                onClick={handleLogout}
                aria-label="Logout"
              />
            </Tooltip>
          </div>
        </div>
      </Sider>

      <Drawer
        placement="left"
        open={mobileOpen}
        onClose={() => setMobileOpen(false)}
        width={240}
        styles={{
          body: {
            padding: 0,
            background: isDark ? "#0F172A" : "#F1F5F9",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            height: "100%",
          },
          header: { display: "none" },
        }}
      >
        <div>
          <div style={{ padding: "12px 16px", borderBottom: "1px solid var(--kortex-border)" }}>
            <KortexLogo variant="header" height={24} />
          </div>
          <Menu
            theme={isDark ? "dark" : "light"}
            mode="inline"
            selectedKeys={selectedMenuKey ? [selectedMenuKey] : []}
            items={menuItems}
            className="kortex-sidebar-menu"
            style={{ borderRight: 0, padding: "4px 0" }}
          />
        </div>

        <div
          style={{
            borderTop: "1px solid var(--kortex-border)",
            padding: "8px 12px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Space size={8}>
            <ThemeToggleSwitch compact placement="top" />
            <Dropdown menu={{ items: profileMenuItems }} trigger={["click"]} placement="topLeft">
              <Button type="text" icon={<UserOutlined />}>
                {capitalize(username)}
              </Button>
            </Dropdown>
          </Space>
          <Button type="text" danger icon={<LogoutOutlined />} onClick={handleLogout} />
        </div>
      </Drawer>

      <Layout>
        <Header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 25,
            height: 44,
            lineHeight: "44px",
            padding: "0 18px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            background: isDark ? "#0F172A" : "#FFFFFF",
            borderBottom: "1px solid var(--kortex-border)",
          }}
        >
          <Space size={12} align="center">
            <Button
              type="text"
              icon={<MenuUnfoldOutlined />}
              onClick={() => setMobileOpen(true)}
              className="kortex-mobile-menu-btn"
              style={{ display: "none" }}
              aria-label="Open menu"
            />
            <div style={{ cursor: "pointer", display: "flex", alignItems: "center" }} onClick={() => navigate("/dashboard")}>
              <KortexLogo variant="header" height={24} />
            </div>
          </Space>

          <Text type="secondary" style={{ fontSize: 12.5 }}>
            Hello, <strong>{capitalize(username)}</strong>
            {role ? ` (${role})` : ""}
          </Text>
        </Header>

        <Content style={{ padding: "12px 18px 20px", maxWidth: 1680, width: "100%", margin: "0 auto" }}>
          {React.isValidElement(children)
            ? React.cloneElement(children, { user_id: userId })
            : children}
        </Content>
      </Layout>
    </Layout>
  );
}
