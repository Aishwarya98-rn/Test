import { getBusinessModelName } from "@/utils/businessModelNames";
import React, { useEffect, useState } from "react";
import axios from "axios";
import {
  Alert,
  Button,
  Card,
  Checkbox,
  Modal,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import { DownloadOutlined, UploadOutlined } from "@ant-design/icons";
import { API_ENDPOINTS } from "@/api/endpoints";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";

const { Text } = Typography;

const RATE = 2.2;
const MONTHS = [
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
];

const MONTH_COLUMNS = [
  { key: "2026-04", label: "April" },
  { key: "2026-05", label: "May" },
  { key: "2026-06", label: "June" },
  { key: "2026-07", label: "July" },
  { key: "2026-08", label: "August" },
  { key: "2026-09", label: "September" },
  { key: "2026-10", label: "October" },
  { key: "2026-11", label: "November" },
];

// Explicitly assumed demo workload. Edit per model when required.
const MODEL_METADATA = {
  Bert_test_model_310125: ["HR", "Open Source", "Private Cloud", 1450],
  GPT_V39: ["IT", "Azure", "API", 2200],
  "Test EMP 1402": ["HR", "AWS", "On Demand", 1250],
  Test_EMP_Model: ["HR", "Open Source", "Private Cloud", 1800],
  Test_Sales_2: ["Sales", "Azure", "On Demand", 2350],
  Test_Sales_Model: ["Sales", "AWS", "API", 2100],
  Test_fin_model: ["Finance", "Azure", "API", 1750],
  dryrun_mar_2210: ["Operations", "Open Source", "Private Cloud", 1150],
  "h2o-danu": ["IT", "Open Source", "Private Cloud", 1600],
  h2o_500m: ["Analytics", "Open Source", "On Demand", 1950],
  h2o_d500m: ["Finance", "AWS", "On Demand", 2250],
  sales_fin_dry_run: ["Sales", "Azure", "API", 2450],
  test_aws_marketing: ["Marketing", "AWS", "On Demand", 1350],
  test_uv: ["Customer Support", "Azure", "API", 2050],
};

const DEFAULT_AVERAGE_QUERIES = 1000;
const QUERY_OVERRIDES = {};

const money = (usd) =>
  usd == null || !Number.isFinite(Number(usd))
    ? "N/A"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(Number(usd) * RATE);

const apiBase = API_ENDPOINTS.CALCULATE_DRIFT.replace(/\/calc_drift$/, "");

const post = (path, body, signal) => {
  const token = window.localStorage.getItem("token");
  if (!token) throw new Error("Please sign in again.");

  return axios.post(`${apiBase}${path}`, body, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
    timeout: 15000,
  });
};

export function FinOpsModelTable({
  selectedModels = [],
  onSelectionChange,
  maxSelection = 3,
  headerActions = null,
}) {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [uploadOpen, setUploadOpen] = useState(false);
  const [uploadFile, setUploadFile] = useState(null);
  const [uploadMessage, setUploadMessage] = useState("");

  const closeUpload = () => {
    setUploadOpen(false);
    setUploadFile(null);
    setUploadMessage("");
  };

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const response = await post("/finops/forecast/models", {}, controller.signal);

        const models = response.data?.models || [];
        const results = [];

        for (let i = 0; i < models.length; i += 4) {
          if (controller.signal.aborted) return;

          const batch = await Promise.all(
            models.slice(i, i + 4).map(async (model) => {
              const res = await post(
                "/finops/forecast",
                {
                  model_name: model.model_name,
                  algorithm: "auto",
                },
                controller.signal
              );
              return res.data;
            })
          );

          results.push(...batch);
        }

        const mapped = results.map((item) => {
          const history = Object.fromEntries(
            (item.historical || []).map((h) => [h.month, h.actual_cost])
          );

          const values = MONTHS.map((m) => history[m]);
          const valid = values.filter(
            (v) => typeof v === "number" && Number.isFinite(v)
          );

          const avgMonthlyCost = valid.length
            ? valid.reduce((a, b) => a + b, 0) / valid.length
            : null;

          const meta = MODEL_METADATA[item.model_name];
          const queries =
            meta?.[3] ?? QUERY_OVERRIDES[item.model_name] ?? DEFAULT_AVERAGE_QUERIES;

          return {
            name: item.model_name,
            history,
            businessFunction: meta?.[0] ?? "N/A",
            modelType: meta?.[1] ?? "N/A",
            consumptionType: meta?.[2] ?? "N/A",
            averageQueries: queries,
            costPerQuery:
              avgMonthlyCost !== null && queries > 0
                ? avgMonthlyCost / queries
                : null,
          };
        });

        if (active) setRows(mapped);
      } catch (err) {
        if (active && err.code !== "ERR_CANCELED") {
          setError(
            err.response?.data?.error ||
              err.message ||
              "Unable to load FinOps models."
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    load();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const toggle = (name) => {
    if (selectedModels.includes(name)) {
      onSelectionChange?.(selectedModels.filter((m) => m !== name));
    } else if (selectedModels.length < maxSelection) {
      onSelectionChange?.([...selectedModels, name]);
    } else {
      message.warning(`Select up to ${maxSelection} models for comparison.`);
    }
  };

  const columns = [
    {
      title: "Select",
      key: "select",
      width: 68,
      align: "center",
      fixed: "left",
      render: (_, row) => {
        const checked = selectedModels.includes(row.name);
        return (
          <Checkbox
            aria-label={`Select ${getBusinessModelName(row.name)}`}
            checked={checked}
            disabled={selectedModels.length >= maxSelection && !checked}
            onChange={() => toggle(row.name)}
          />
        );
      },
    },
    {
      title: "Business Function",
      dataIndex: "businessFunction",
      key: "businessFunction",
    },
    {
      title: "Model Used",
      dataIndex: "name",
      key: "name",
      render: (name) => (
        <Text strong style={{ color: "#00338D" }}>
          {getBusinessModelName(name)}
        </Text>
      ),
    },
    {
      title: "Model Type",
      dataIndex: "modelType",
      key: "modelType",
      render: (val) => <Tag>{val}</Tag>,
    },
    {
      title: "Consumption Type",
      dataIndex: "consumptionType",
      key: "consumptionType",
    },
    ...MONTH_COLUMNS.map(({ key, label }) => ({
      title: label,
      key,
      align: "right",
      render: (_, row) => money(row.history?.[key]),
    })),
    {
      title: "Average Queries/Month",
      dataIndex: "averageQueries",
      key: "averageQueries",
      align: "right",
      render: (val) => Number(val || 0).toLocaleString("en-IN"),
    },
    {
      title: "Average Cost/Query",
      dataIndex: "costPerQuery",
      key: "costPerQuery",
      align: "right",
      render: (val) => money(val),
    },
  ];

  return (
    <Card
      title="Kortex Model Cost Overview"
      extra={
        <Space wrap>
          <Button
            icon={<UploadOutlined />}
            onClick={() => {
              setUploadFile(null);
              setUploadMessage("");
              setUploadOpen(true);
            }}
          >
            Upload Data
          </Button>
          {headerActions}
        </Space>
      }
    >
      <Space direction="vertical" size={4} style={{ marginBottom: 12, width: "100%" }}>
        <Text type="secondary">Monthly Expenditure | April-November 2026 | INR</Text>
        <Text type="secondary" style={{ fontSize: 12 }}>
          Select up to {maxSelection} models for comparison. Average queries/month values.
        </Text>
      </Space>

      {loading ? (
        <LoadingSpinner tip="Loading FinOps models..." />
      ) : error ? (
        <Alert type="error" showIcon message={error} />
      ) : (
        <Table
          rowKey="name"
          columns={columns}
          dataSource={rows}
          pagination={false}
          scroll={{ x: "max-content" }}
          size="small"
        />
      )}

      <Modal
        open={uploadOpen}
        onCancel={closeUpload}
        title="Upload FinOps Data"
        footer={[
          <Button key="cancel" onClick={closeUpload}>
            Cancel
          </Button>,
          <Button
            key="upload"
            type="primary"
            disabled={!uploadFile}
            onClick={() => {
              setUploadMessage(
                "File selected successfully. Data import is not enabled in this preview."
              );
            }}
          >
            Upload Data
          </Button>,
        ]}
      >
        <Space direction="vertical" size="middle" style={{ width: "100%", marginTop: 8 }}>
          <Card size="small">
            <Space direction="vertical" size="small" style={{ width: "100%" }}>
              <Text>
                Download the Excel template to prepare your data using the required columns.
              </Text>
              <a href="/FinOps_Upload_Template.xlsx" download>
                <Button icon={<DownloadOutlined />}>Download Template</Button>
              </a>
            </Space>
          </Card>

          <div>
            <Text strong style={{ display: "block", marginBottom: 8 }}>
              Select Excel File
            </Text>
            <input
              id="finops-upload-file"
              type="file"
              accept=".xlsx"
              style={{
                width: "100%",
                padding: 10,
                borderRadius: 8,
                border: "1px solid var(--ant-color-border, #d9d9d9)",
              }}
              onChange={(event) => {
                const file = event.target.files?.[0] || null;
                setUploadFile(
                  file && file.name.toLowerCase().endsWith(".xlsx") ? file : null
                );
                setUploadMessage("");
              }}
            />
            {uploadFile && (
              <Text
                type="secondary"
                style={{ display: "block", marginTop: 8, wordBreak: "break-all" }}
              >
                Selected: {uploadFile.name}
              </Text>
            )}
          </div>

          {uploadMessage && (
            <Alert type="success" showIcon message={uploadMessage} />
          )}
        </Space>
      </Modal>
    </Card>
  );
}
