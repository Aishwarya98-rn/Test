import { useEffect, useState } from "react";
import {
  Alert,
  Button,
  Card,
  DatePicker,
  Space,
  Table,
  Tag,
  message,
} from "antd";
import {
  DownloadOutlined,
  FilterOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { useTabPermission } from "../utils/permissions";
import { API_ENDPOINTS } from "../api/endpoints";

export default function AuditLogsPage({ user_id }) {
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(8, user_id);

  const [startDate, setStartDate] = useState(null);
  const [endDate, setEndDate] = useState(null);
  const [auditLogs, setAuditLogs] = useState([]);
  const [filteredAuditLogs, setFilteredAuditLogs] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  const fetchAuditLogs = async () => {
    setIsLoading(true);
    setError("");
    try {
      const storedId = localStorage.getItem("userid");
      const response = await fetch(API_ENDPOINTS.AUDIT_LOG, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ user_id: storedId ? parseInt(storedId, 10) : null }),
      });

      if (!response.ok) {
        if (response.status === 403) {
          throw new Error("No enough permissions for user!");
        }
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const raw = await response.json();
      const sorted = (Array.isArray(raw) ? raw : []).sort(
        (a, b) => new Date(b.timestamp) - new Date(a.timestamp)
      );
      setAuditLogs(sorted);
      setFilteredAuditLogs(sorted);
      setCurrentPage(1);
    } catch (err) {
      setError(err?.message || "Failed to load audit logs");
      message.error(err?.message || "Failed to load audit logs");
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchAuditLogs();
  }, []);

  const handleFilter = () => {
    if (!startDate && !endDate) {
      setFilteredAuditLogs(auditLogs);
      setCurrentPage(1);
      return;
    }
    const startMs = startDate ? startDate.startOf("day").valueOf() : -Infinity;
    const endMs = endDate ? endDate.endOf("day").valueOf() : Infinity;
    const filtered = auditLogs.filter((log) => {
      const ts = new Date(log.timestamp).getTime();
      return ts >= startMs && ts <= endMs;
    });
    setFilteredAuditLogs(filtered);
    setCurrentPage(1);
  };

  const handleReset = () => {
    setStartDate(null);
    setEndDate(null);
    setFilteredAuditLogs(auditLogs);
    setCurrentPage(1);
  };

  const handleDownloadCsv = () => {
    if (!filteredAuditLogs.length) return;
    const headers = [
      "Action",
      "API Endpoint",
      "Client IP",
      "HTTP Method",
      "ID",
      "Status Code",
      "Timestamp",
      "User ID",
    ];
    const escapeCell = (v) => `"${String(v ?? "").replace(/"/g, '""')}"`;
    const rows = filteredAuditLogs.map((row) => [
      escapeCell(row.action),
      escapeCell(row.api_endpoint),
      escapeCell(row.client_ip),
      escapeCell(row.http_method),
      escapeCell(row.id),
      escapeCell(row.status_code),
      escapeCell(row.timestamp),
      escapeCell(row.user_id),
    ]);
    const csv = [headers.join(","), ...rows.map((r) => r.join(","))].join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "AuditTrailsData.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  };

  const columns = [
    { title: "Action", dataIndex: "action", key: "action" },
    { title: "API Endpoint", dataIndex: "api_endpoint", key: "api_endpoint" },
    { title: "Client IP", dataIndex: "client_ip", key: "client_ip" },
    {
      title: "HTTP Method",
      dataIndex: "http_method",
      key: "http_method",
      render: (m) => <Tag color="blue">{m}</Tag>,
    },
    { title: "ID", dataIndex: "id", key: "id" },
    {
      title: "Status Code",
      dataIndex: "status_code",
      key: "status_code",
      render: (code) => (
        <Tag color={Number(code) >= 400 ? "error" : "success"}>{code}</Tag>
      ),
    },
    { title: "Timestamp", dataIndex: "timestamp", key: "timestamp" },
    { title: "User ID", dataIndex: "user_id", key: "user_id" },
  ];

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  return (
    <div>
      <PageHeroBanner
        title="Audit Trails"
        subtitle="Inspect platform API activity, HTTP methods, status codes, and export compliance trails"
      />

      {!hasPage("audit logs") || tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Card
          title={`Audit Trail Events (${filteredAuditLogs.length})`}
          extra={
            <Space wrap>
              <DatePicker
                placeholder="From Date"
                value={startDate}
                onChange={setStartDate}
              />
              <DatePicker
                placeholder="To Date"
                value={endDate}
                onChange={setEndDate}
              />
              <Button
                type="primary"
                icon={<FilterOutlined />}
                onClick={handleFilter}
              >
                Filter Audit Trails
              </Button>
              <Button icon={<ReloadOutlined />} onClick={handleReset}>
                Reset
              </Button>
              <Button
                icon={<DownloadOutlined />}
                disabled={filteredAuditLogs.length === 0}
                onClick={handleDownloadCsv}
              >
                Export CSV
              </Button>
            </Space>
          }
        >
          {error && (
            <Alert
              type="error"
              message={error}
              showIcon
              style={{ marginBottom: 16 }}
            />
          )}
          <Table
            rowKey={(r, idx) => `${r.id || r.timestamp}-${idx}`}
            columns={columns}
            dataSource={filteredAuditLogs}
            loading={isLoading}
            scroll={{ x: "max-content" }}
            pagination={{
              current: currentPage,
              pageSize: 10,
              showSizeChanger: false,
              showQuickJumper: true,
              onChange: (page) => setCurrentPage(page),
            }}
          />
        </Card>
      )}
    </div>
  );
}
