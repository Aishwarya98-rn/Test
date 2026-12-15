import React from "react";
import { Button, Card, Empty, Space, Typography } from "antd";
import { PlusOutlined, ReloadOutlined } from "@ant-design/icons";

const { Text } = Typography;

export function SearchInsightsSessionsPanel({
  sessions = [],
  selectedSessionId,
  selectedSession,
  history = [],
  loading,
  onRefresh,
  onSelect,
  onNew,
  onOpenResult,
}) {
  const formatDate = (value) => {
    if (!value) return "";
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? String(value) : parsed.toLocaleString();
  };

  return (
    <Card
      size="small"
      title="Search sessions"
      extra={
        <Button size="small" icon={<ReloadOutlined />} onClick={onRefresh} loading={loading}>
          Refresh
        </Button>
      }
    >
      <Space direction="vertical" style={{ width: "100%" }} size={12}>
        <Button type="primary" block icon={<PlusOutlined />} onClick={onNew}>
          New analysis
        </Button>

        {!loading && sessions.length === 0 && (
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No saved Search Insights sessions yet." />
        )}

        <div style={{ maxHeight: 200, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
          {sessions.map((session) => {
            const active = selectedSessionId === session.session_id;
            return (
              <Card
                key={session.session_id}
                size="small"
                hoverable
                onClick={() => onSelect(session.session_id)}
                style={{
                  cursor: "pointer",
                  borderColor: active ? "var(--kpmg-royal)" : undefined,
                  background: active ? "rgba(30, 73, 226, 0.08)" : undefined,
                }}
                styles={{ body: { padding: 10 } }}
              >
                <Text strong style={{ display: "block", fontSize: 13 }}>{session.session_name}</Text>
                <Text type="secondary" style={{ display: "block", fontSize: 11.5 }}>
                  {(session.files || []).join(", ")}
                </Text>
                <Text type="secondary" style={{ fontSize: 11 }}>{formatDate(session.updated_on)}</Text>
              </Card>
            );
          })}
        </div>

        {selectedSession && (
          <div style={{ borderTop: "1px solid var(--kortex-border)", paddingTop: 12 }}>
            <Text strong style={{ display: "block" }}>{selectedSession.session_name}</Text>
            <Text type="secondary" style={{ fontSize: 12, display: "block", marginBottom: 8 }}>
              {(selectedSession.files || []).join(", ")}
            </Text>
            <Text strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
              Previous investigations
            </Text>
            {history.length === 0 ? (
              <Text type="secondary" style={{ fontSize: 12 }}>No completed investigations.</Text>
            ) : (
              <div style={{ maxHeight: 180, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
                {history.map((run) => (
                  <Card
                    key={run.run_id}
                    size="small"
                    hoverable
                    onClick={() => onOpenResult(run)}
                    styles={{ body: { padding: 8 } }}
                  >
                    <Text strong style={{ fontSize: 12, display: "block" }}>
                      {run.query || "Analyze all content"}
                    </Text>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {formatDate(run.created_on)}
                    </Text>
                  </Card>
                ))}
              </div>
            )}
          </div>
        )}
      </Space>
    </Card>
  );
}
