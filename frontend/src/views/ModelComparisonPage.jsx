import React, { useEffect, useState } from "react";
import { Button, Card, Select, Space, Table, Typography } from "antd";
import { ReloadOutlined } from "@ant-design/icons";
import { deployedTable, modelMetricsComparison } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { getBusinessModelName } from "@/utils/businessModelNames";

const { Text } = Typography;

export function ModelComparisonPage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(1, user_id);
  const [model, setModel] = useState("Test_Marketing_model");
  const [modelData, setModelData] = useState({});
  const [modelList, setModelList] = useState([]);

  const getDataMetrics = (modelName) => {
    modelMetricsComparison(modelName)
      .then((res) => setModelData(res.data || {}))
      .catch(() => setModelData({}));
  };

  useEffect(() => {
    deployedTable()
      .then((res) => setModelList(res.data?.Result || []))
      .catch(() => setModelList([]));
    getDataMetrics(model);
  }, []);

  if (permLoading) return <LoadingSpinner />;

  const tabs = [
    { key: "metrics", label: "Model Metrics", path: "/model-marketplace", allowed: hasPage("model metric") },
    { key: "comparison", label: "Model Comparison", path: "/model-comparison", allowed: hasPage("model comparison") },
    { key: "dashboard", label: "Metric Dashboard", path: "/monitoring-and-observability", allowed: hasPage("metric dashboard") },
    { key: "drift", label: "Drift", path: "/monitoring-and-observability?Drift", allowed: hasPage("drift") },
  ];

  const metricsArray = modelData?.metrics || [];

  const evalMetricRows = [
    { key: "perplexity", label: "Perplexity", field: "perplexity" },
    { key: "bleu", label: "BLEU Score", field: "bleu" },
    { key: "groundedness", label: "Groundedness", field: "groundedness" },
    { key: "entropy", label: "Entropy", field: "entropy" },
    { key: "rouge_1", label: "ROUGE-1 Score", field: "rouge_1" },
    { key: "rouge_2", label: "ROUGE-2 Score", field: "rouge_2" },
    { key: "rouge_l", label: "ROUGE-L Score", field: "rouge_l" },
  ];

  const hyperParamRows = [
    { key: "lora_alpha", label: "LoRA alpha", field: "lora_alpha" },
    { key: "lora_r", label: "LoRA R", field: "lora_r" },
    { key: "max_grad_norm", label: "Max gradient norm", field: "max_grad_norm" },
    { key: "weight_decay", label: "Weight decay", field: "weight_decay" },
    { key: "lora_dropout", label: "LoRA dropout", field: "lora_dropout" },
    { key: "gradient_checkpointing", label: "Gradient checkpointing", field: "gradient_checkpointing" },
  ];

  const buildColumns = (firstTitle) => [
    { title: firstTitle, dataIndex: "label", key: "label", fixed: "left", width: 210 },
    ...metricsArray.map((item, idx) => ({
      title: item.finetuned_model,
      key: `${item.finetuned_model}-${idx}`,
      render: (_, row) => {
        const val = item.metrics?.[row.field];
        return typeof val === "number" ? val.toFixed(2) : val || "NA";
      },
    })),
  ];

  return (
    <div>
      <PageHeroBanner
        title="Model Management"
        subtitle="Compare fine-tuned model evaluation metrics and hyperparameter configurations side by side"
        backgroundImage="/modelmarketplace.png"
        variant="management"
        tabs={tabs}
        activeKey="comparison"
      />

      {!hasPage("model comparison") ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={20}>
          <Card>
            <Space wrap size={12}>
              <Text strong>Select Models:</Text>
              <Select
                style={{ width: 260 }}
                value={model || undefined}
                placeholder="Select"
                onChange={(val) => setModel(val || "")}
                options={[
                  { value: "", label: "Select" },
                  ...[...new Set(
 modelList.map((item) => item.user_model_name).filter(Boolean)
 )].map((name) => ({
 value: name,
 label: getBusinessModelName(name),
 })),
                ]}
              />
              <Button type="primary" onClick={() => model && getDataMetrics(model)}>
                Compare
              </Button>
              <Button icon={<ReloadOutlined />} onClick={() => setModel("default")} />
            </Space>
          </Card>

          <Card title="Model Metrics">
            <Table
              rowKey="key"
              pagination={false}
              scroll={{ x: true }}
              columns={buildColumns("Model Metrics")}
              dataSource={metricsArray.length > 0 ? evalMetricRows : []}
              locale={{ emptyText: "No evaluation data is available for the selected model." }}
            />
          </Card>

          <Card title="Hyper parameters">
            <Table
              rowKey="key"
              pagination={false}
              scroll={{ x: true }}
              columns={buildColumns("Hyper parameters")}
              dataSource={metricsArray.length > 0 ? hyperParamRows : []}
              locale={{ emptyText: "No hyperparameter data is available for the selected model." }}
            />
          </Card>
        </Space>
      )}
    </div>
  );
}
