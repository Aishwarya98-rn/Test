import React, { useMemo, useState } from "react";
import { useRouter } from "next/router";
import {
  Alert,
  Button,
  Card,
  Col,
  Empty,
  Input,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
} from "antd";
import {
  ArrowRightOutlined,
  DownloadOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
} from "@ant-design/icons";
import { MetricStatCard } from "@/components/molecules/MetricStatCard";
import { exportChartToCsv } from "@/utils/chartExport";

const { Text } = Typography;

const RISK_TAG_COLOR = {
  HIGH: "error",
  MEDIUM: "warning",
  LOW: "success",
};

const TIME_RANGE_OPTIONS = [
  { value: "24h", label: "Last 24h" },
  { value: "7d", label: "Last 7d" },
  { value: "30d", label: "Last 30d" },
  { value: "all", label: "All Time" },
];

function formatControlCell(value) {
  if (typeof value !== "number" || !Number.isFinite(value)) return "—";
  return `${value}%`;
}

export function AiSecurityFleetCard({
  data,
  loading,
  error,
  timeRange,
  onTimeRangeChange,
  onRefresh,
}) {
  const router = useRouter();
  const [search, setSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");

  const fleet = data?.fleet || {};
  const rawPipelines = useMemo(
    () => (Array.isArray(data?.pipelines) ? data.pipelines : []),
    [data]
  );
  const isAdminScope = data?.scope === "all";
  const riskCounts = fleet.risk_counts || { HIGH: 0, MEDIUM: 0, LOW: 0 };

  const filteredPipelines = useMemo(() => {
    const query = search.trim().toLowerCase();
    return rawPipelines.filter((item) => {
      const risk = String(item.risk_level || "LOW").toUpperCase();
      if (riskFilter !== "ALL" && risk !== riskFilter) return false;
      if (query) {
        const hay = [
          item.pipeline,
          item.owner_user_id != null ? `User ${item.owner_user_id}` : "",
          risk,
        ]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });
  }, [rawPipelines, search, riskFilter]);

  const handleExportCsv = () => {
    if (!filteredPipelines.length) return;
    const rows = filteredPipelines.map((p) => ({
      Pipeline: p.pipeline,
      ...(isAdminScope ? { Owner: `User ${p.owner_user_id}` } : {}),
      "AI Score (%)": p.score ?? "N/A",
      "Risk Level": p.risk_level || "LOW",
      "Prompt Security (%)": p.control_scores?.prompt_security ?? "N/A",
      "Retrieval Security (%)": p.control_scores?.retrieval_security ?? "N/A",
      "Data Protection (%)": p.control_scores?.data_protection ?? "N/A",
      "Model Security (%)": p.control_scores?.model_security ?? "N/A",
      "Flagged Queries": p.flagged_queries ?? 0,
      "Blocked by Guardrails": p.blocked_queries ?? 0,
      "Total Queries": p.total_queries ?? 0,
    }));
    exportChartToCsv(rows, "kortex-ai-security-pipelines");
  };

  const columns = [
    {
      title: "Pipeline Name",
      dataIndex: "pipeline",
      key: "pipeline",
      sorter: (a, b) => String(a.pipeline || "").localeCompare(String(b.pipeline || "")),
      render: (name) => <Text strong>{name}</Text>,
    },
    ...(isAdminScope
      ? [
          {
            title: "Owner",
            dataIndex: "owner_user_id",
            key: "owner_user_id",
            sorter: (a, b) => (a.owner_user_id || 0) - (b.owner_user_id || 0),
            render: (id) => (id != null ? `User ${id}` : "—"),
          },
        ]
      : []),
    {
      title: "AI Score",
      dataIndex: "score",
      key: "score",
      sorter: (a, b) => (a.score ?? 101) - (b.score ?? 101),
      render: (score) =>
        typeof score === "number" && Number.isFinite(score) ? (
          <Text strong style={{ color: score < 70 ? "#DC2626" : score < 90 ? "#D97706" : "#059669" }}>
            {score}%
          </Text>
        ) : (
          "—"
        ),
    },
    {
      title: "Risk Level",
      dataIndex: "risk_level",
      key: "risk_level",
      render: (risk) => {
        const level = String(risk || "LOW").toUpperCase();
        return <Tag color={RISK_TAG_COLOR[level] || "default"}>{level}</Tag>;
      },
    },
    {
      title: "Prompt Security",
      key: "prompt_security",
      render: (_, r) => formatControlCell(r.control_scores?.prompt_security),
    },
    {
      title: "Retrieval",
      key: "retrieval_security",
      render: (_, r) => formatControlCell(r.control_scores?.retrieval_security),
    },
    {
      title: "Data Protection",
      key: "data_protection",
      render: (_, r) => formatControlCell(r.control_scores?.data_protection),
    },
    {
      title: "Model Security",
      key: "model_security",
      render: (_, r) => formatControlCell(r.control_scores?.model_security),
    },
    {
      title: "Flagged / Queries",
      key: "flagged",
      sorter: (a, b) => (a.flagged_queries || 0) - (b.flagged_queries || 0),
      render: (_, r) => `${r.flagged_queries ?? 0} / ${r.total_queries ?? 0}`,
    },
  ];

  return (
    <Card
      size="small"
      title={
        <Space size={8} wrap>
          <SafetyCertificateOutlined style={{ color: "#059669" }} />
          <Text strong style={{ fontSize: 14 }}>
            AI Security — Pipeline Inventory
          </Text>
          <Tag color="green">{fleet.total_pipelines ?? rawPipelines.length} Pipelines</Tag>
          {isAdminScope && <Tag color="blue">All Users (Admin)</Tag>}
        </Space>
      }
      extra={
        <Space size={8} wrap>
          <Select
            size="small"
            value={timeRange}
            onChange={onTimeRangeChange}
            options={TIME_RANGE_OPTIONS}
            style={{ width: 112 }}
          />
          <Button
            size="small"
            icon={<ReloadOutlined />}
            loading={loading}
            onClick={onRefresh}
          >
            Refresh
          </Button>
          <Button
            size="small"
            icon={<DownloadOutlined />}
            disabled={!filteredPipelines.length}
            onClick={handleExportCsv}
          >
            Export CSV
          </Button>
          <Button
            size="small"
            type="link"
            onClick={() => router.push("/ai-security")}
          >
            View in AI Security <ArrowRightOutlined />
          </Button>
        </Space>
      }
    >
      <Space direction="vertical" size={12} style={{ width: "100%" }}>
        {error && <Alert type="warning" showIcon message={error} />}

        <Row gutter={[12, 12]}>
          <Col xs={24} sm={12} lg={6}>
            <MetricStatCard
              label="Avg AI Security Score"
              value={
                typeof fleet.avg_score === "number" && Number.isFinite(fleet.avg_score)
                  ? `${fleet.avg_score}%`
                  : "—"
              }
              helper={`${fleet.assessed_pipelines ?? 0} of ${fleet.total_pipelines ?? 0} with queries`}
              accentColor="#059669"
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <MetricStatCard
              label="High / Medium / Low Risk"
              value={`${riskCounts.HIGH ?? 0} / ${riskCounts.MEDIUM ?? 0} / ${riskCounts.LOW ?? 0}`}
              helper="Across all monitored pipelines"
              accentColor="#DC2626"
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <MetricStatCard
              label="Queries Analyzed"
              value={(fleet.total_queries ?? 0).toLocaleString()}
              helper={isAdminScope ? "Fleet-wide logged queries" : "Your logged queries"}
              accentColor="#0284C7"
            />
          </Col>
          <Col xs={24} sm={12} lg={6}>
            <MetricStatCard
              label="Flagged Queries"
              value={(fleet.flagged_queries ?? 0).toLocaleString()}
              helper={`${fleet.blocked_queries ?? 0} blocked by guardrails`}
              accentColor="#D97706"
            />
          </Col>
        </Row>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 8,
          }}
        >
          <Input.Search
            size="small"
            allowClear
            placeholder={`Search ${rawPipelines.length} pipelines...`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ width: 240 }}
          />
          <Space size={6} wrap>
            {[
              { key: "ALL", label: `All (${rawPipelines.length})` },
              { key: "HIGH", label: `High (${riskCounts.HIGH ?? 0})` },
              { key: "MEDIUM", label: `Medium (${riskCounts.MEDIUM ?? 0})` },
              { key: "LOW", label: `Low (${riskCounts.LOW ?? 0})` },
            ].map((pill) => (
              <Tag.CheckableTag
                key={pill.key}
                checked={riskFilter === pill.key}
                onChange={() => setRiskFilter(pill.key)}
              >
                {pill.label}
              </Tag.CheckableTag>
            ))}
          </Space>
        </div>

        {!loading && rawPipelines.length === 0 ? (
          <Empty description="No RAG pipelines found." />
        ) : (
          <Table
            rowKey={(r) => r.key || `${r.owner_user_id}:${r.pipeline}`}
            size="small"
            loading={loading}
            columns={columns}
            dataSource={filteredPipelines}
            pagination={{ pageSize: 5, showSizeChanger: true, pageSizeOptions: ["5", "10", "25", "50"] }}
            scroll={{ x: "max-content" }}
          />
        )}
      </Space>
    </Card>
  );
}
