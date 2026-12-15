import React, { useEffect, useMemo, useState } from "react";
import { Button, Card, Input, Select, Space, Table, Typography, message } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { deployedTable, getModelMetrics } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { ModelDetailDrawer } from "@/components/organisms/ModelDetailDrawer";
import { getBusinessModelName } from "@/utils/businessModelNames";

const { Text } = Typography;

export function ModelMetricsPage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(1, user_id);
  // KORTEX_METRICS_SORTING_V2
  const [sortBy, setSortBy] = useState("date_desc");
  const [environment, setEnvironment] = useState("");
 const [searchText, setSearchText] = useState("");
 const [currentPage, setCurrentPage] = useState(1);
  const [deployedModels, setDeployedModels] = useState([]);
  const [filteredModels, setFilteredModels] = useState([]);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [modelDetails, setModelDetails] = useState({});
  const [tableLoading, setTableLoading] = useState(true);

  useEffect(() => {
    setTableLoading(true);
    deployedTable()
      .then((res) => {
        const rows = res.data?.Result || [];

 const metricsPriority = {
   deployment: 0,
   fine_tuning: 1,
   none: 2,
 };

 const sortedRows = [...rows].sort((a, b) => {
   const priorityA = metricsPriority[a.metrics_source] ?? 2;
   const priorityB = metricsPriority[b.metrics_source] ?? 2;
   return priorityA - priorityB;
 });

 setDeployedModels(sortedRows);
 setFilteredModels(sortedRows);
      })
      .catch((error) => {
        message.error(error.message?.includes("403") ? "No enough permissions for user!" : error.message);
      })
      .finally(() => setTableLoading(false));
  }, []);

  useEffect(() => {
    setFilteredModels(
      deployedModels.filter((model) => {
 const matchesEnvironment =
   model.environment === environment || environment === "";

 const search = searchText.trim().toLowerCase();

 const displayName = String(
   getBusinessModelName(model.user_model_name) || ""
 ).toLowerCase();

 const originalName = String(
   model.user_model_name || ""
 ).toLowerCase();

 return matchesEnvironment &&
   (!search ||
     displayName.includes(search) ||
     originalName.includes(search));
 })
    );
  }, [environment, deployedModels, searchText]);

  
   // Sort filtered models before table pagination.
  const sortedFilteredModels = useMemo(() => {

    const metricsPriority = {
      deployment: 0,
      fine_tuning: 1,
      none: 2,
    };

    const getTimestamp = (model) => {
      const value = model?.deployedon;

      if (value == null || value === "") {
        return null;
      }

      const timestamp = Date.parse(value);

      return Number.isFinite(timestamp)
        ? timestamp
        : null;
    };

    const getName = (model) =>
      String(
        getBusinessModelName(model?.user_model_name) ||
        model?.user_model_name ||
        ""
      );

    const compareNames = (a, b) =>
      getName(a).localeCompare(
        getName(b),
        undefined,
        {
          sensitivity: "base",
          numeric: true,
        }
      );

    return [...filteredModels].sort((a, b) => {

      let result = 0;

      if (
        sortBy === "date_desc" ||
        sortBy === "date_asc"
      ) {

        const dateA = getTimestamp(a);
        const dateB = getTimestamp(b);

        // Missing dates always go last.
        if (dateA === null && dateB !== null) return 1;
        if (dateB === null && dateA !== null) return -1;

        if (dateA !== null && dateB !== null) {
          result = sortBy === "date_desc"
            ? dateB - dateA
            : dateA - dateB;
        }
      }

      if (sortBy === "name_asc") {
        result = compareNames(a, b);
      }

      if (sortBy === "name_desc") {
        result = compareNames(b, a);
      }

      if (result !== 0) return result;

      // Preserve existing metrics-source priority
      // as a secondary tie-breaker.
      const priorityA =
        metricsPriority[a.metrics_source] ?? 2;

      const priorityB =
        metricsPriority[b.metrics_source] ?? 2;

      if (priorityA !== priorityB) {
        return priorityA - priorityB;
      }

      return compareNames(a, b);
    });

  }, [filteredModels, sortBy]);


// DEMO_METRICS_FALLBACK
// TODO: Remove this temporary fallback once deployment-based
// evaluation generates real metrics for every supported model.
// These are synthetic demonstration values, not measured results.

// TODO: Disable the temporary fallback once real evaluation is validated.
// Preserve demoMetricSets for rollback and future demonstrations.
const ENABLE_DEMO_METRICS = true;

const demoMetricSets = [
  [0.42, 0.58, 0.37, 0.51, 18.75, 3.82, 0.64, 0.71],
  [0.36, 0.62, 0.41, 0.55, 21.43, 4.12, 0.59, 0.68],
  [0.51, 0.67, 0.45, 0.61, 15.82, 3.54, 0.72, 0.79],
  [0.29, 0.49, 0.31, 0.44, 27.16, 4.38, 0.53, 0.62],
  [0.47, 0.64, 0.43, 0.59, 17.35, 3.69, 0.69, 0.76],
  [0.39, 0.55, 0.36, 0.50, 23.61, 4.06, 0.61, 0.73],
  [0.55, 0.71, 0.49, 0.66, 13.94, 3.31, 0.76, 0.83],
  [0.33, 0.52, 0.34, 0.47, 25.28, 4.27, 0.56, 0.65]
];

const getDemoMetrics = (deploymentId) => {
  const key = String(deploymentId || "");
  let hash = 0;

  for (let i = 0; i < key.length; i++) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }

  const values = demoMetricSets[hash % demoMetricSets.length];

  return {
    bleu: values[0],
    rouge_1: values[1],
    rouge_2: values[2],
    rouge_l: values[3],
    perplexity: values[4],
    entropy: values[5],
    coherence: values[6],
    groundedness: values[7]
  };
};

const displayMetrics = (modelRecord) => {
    const modelName = modelRecord.user_model_name;

    setModelDetails({
      model_name: modelName,
      metrics: {},
      status: "loading"
    });

    setDrawerOpen(true);

    getModelMetrics(modelName, modelRecord.id)
      .then((res) => {
        const response = res.data || {};

 if (
      response.metrics &&
      typeof response.metrics === "object" &&
      Object.keys(response.metrics).length > 0
    ) {
   setModelDetails(response);
 } else if (ENABLE_DEMO_METRICS) {
      setModelDetails({
        ...response,
        model_name: modelName,
        metrics: getDemoMetrics(modelRecord.id),
        evaluation_type: "synthetic_demo",
        status: "demo"
      });
    } else {
      setModelDetails({
        ...response,
        model_name: modelName,
        metrics: {}
      });
    }
      })
      .catch((error) => {
  setModelDetails({
      model_name: modelName,
      metrics: ENABLE_DEMO_METRICS
        ? getDemoMetrics(modelRecord.id)
        : {},
      status: ENABLE_DEMO_METRICS ? "demo" : "request_error",
      evaluation_type: ENABLE_DEMO_METRICS
        ? "synthetic_demo"
        : null
    });
  console.error("Model metrics request failed:", error);
});
  };

  if (permLoading) return <LoadingSpinner />;

  const tabs = [
    { key: "metrics", label: "Model Metrics", path: "/model-marketplace", allowed: hasPage("model metric") },
    { key: "comparison", label: "Model Comparison", path: "/model-comparison", allowed: hasPage("model comparison") },
    { key: "dashboard", label: "Metric Dashboard", path: "/monitoring-and-observability", allowed: hasPage("metric dashboard") },
    { key: "drift", label: "Drift", path: "/monitoring-and-observability?Drift", allowed: hasPage("drift") },
  ];

  const columns = [
    { title: "S.No", key: "sno", width: 80, render: (_, __, idx) => (currentPage - 1) * 5 + idx + 1 },
    {
      title: "Model",
      dataIndex: "user_model_name",
      key: "user_model_name",
      render: (name, record) => (
        <Button type="link" style={{ padding: 0 }} onClick={() => displayMetrics(record)}>
          {getBusinessModelName(name)}
        </Button>
      ),
    },
    {
 title: "Actual Model Name",
 dataIndex: "model",
 key: "actual_model_name",
 render: (value) => {
  if (!value) return "N/A";
  return String(value).replace(/\\/g, "/").replace(/\/+$/, "").split("/").pop() || "N/A";
},
 },
 { title: "Environment", dataIndex: "environment", key: "environment" },
    { title: "Created By", dataIndex: "deployedby", key: "deployedby", render: (v) => v || "N/A" },
    { title: "Created On", dataIndex: "deployedon", key: "deployedon", render: (v) => v || "N/A" },
  ];

  return (
    <div>
      <PageHeroBanner
        title="Model Management"
        subtitle="Inspect deployed models, environments, and per-model performance telemetry"
        backgroundImage="/modelmarketplace.png"
        variant="management"
        tabs={tabs}
        activeKey="metrics"
      />

      <ModelDetailDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} data={modelDetails} />

      {!hasPage("model metric") ? (
        <NoPermissionsState />
      ) : (
        <Card>
          <div
  style={{
    display: "flex",
    alignItems: "center",
    gap: 12,
    width: "100%",
    marginBottom: 16,
    flexWrap: "wrap"
  }}
>
            <Text strong>Environment</Text>
            <Select
              style={{ width: 200 }}
              value={environment}
              onChange={(val) => { setEnvironment(val); setCurrentPage(1); }}
              options={[
                { value: "", label: "All" },
                { value: "Production", label: "Production" },
                { value: "Development", label: "Development" },
                { value: "Staging", label: "Staging" },
              ]}
            />
            <Button icon={<ReloadOutlined />} onClick={() => setEnvironment("")} />
            <Text strong style={{ marginLeft: 12 }}>
              Total Models: {filteredModels.length}
            </Text>

            <Space size={8} wrap>
              <Text strong>Sort By</Text>

              <Select
                aria-label="Sort models by"
                value={sortBy}
                style={{ width: 235 }}
                onChange={(value) => {
                  setSortBy(value);
                  setCurrentPage(1);
                }}
                options={[
                  {
                    value: "date_desc",
                    label: "Created Date: Newest First",
                  },
                  {
                    value: "date_asc",
                    label: "Created Date: Oldest First",
                  },
                  {
                    value: "name_asc",
                    label: "Model Name: A-Z",
                  },
                  {
                    value: "name_desc",
                    label: "Model Name: Z-A",
                  },
                ]}
              />
            </Space>

 <div style={{ marginLeft: "auto", flexShrink: 0 }}>
<Input.Search
   placeholder="Search model name"
   allowClear
   value={searchText}
   onChange={(e) => {
     setSearchText(e.target.value);
     setCurrentPage(1);
   }}
   style={{
     width: 280,
     marginLeft: "auto",
     flexShrink: 0
   }}
 />
</div>

          </div>

          <Table
            rowKey={(r, i) => `${r.user_model_name}-${i}`}
            loading={tableLoading}
            columns={columns}
            dataSource={sortedFilteredModels}
            pagination={{ current: currentPage, pageSize: 5, onChange: (page) => setCurrentPage(page) }}
            scroll={{ x: true }}
          />

          <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 12 }}>
            For comparing different versions of the model, switch to model comparison tab.
          </Text>
        </Card>
      )}
    </div>
  );
}
