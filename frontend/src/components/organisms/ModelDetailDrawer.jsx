import React from "react";
import { Card, Drawer, Empty, Space, Typography } from "antd";
import { InfoTooltipIcon } from "@/components/atoms/InfoTooltipIcon";
import { getBusinessModelName } from "@/utils/businessModelNames";

const { Text } = Typography;

function formatSmallNumber(value, decimalPlaces) {
  if (typeof value !== "number") return String(value);
  if (Math.abs(value) < 1e-10) return value.toExponential(decimalPlaces);
  return value.toFixed(decimalPlaces);
}

function getMetricDescription(metricName) {
  switch (metricName.toLowerCase()) {
    case "coherence":
    case "bleu":
    case "rouge_1":
    case "rouge_2":
    case "rouge_l":
    case "groundedness":
      return "Higher is better";
    case "perplexity":
      return "Lower is better";
    case "entropy":
      return "Depends on context";
    default:
      return "";
  }
}

function getMetricRange(metricName) {
  switch (metricName.toLowerCase()) {
    case "coherence":
    case "bleu":
    case "rouge_1":
    case "rouge_2":
    case "rouge_l":
    case "groundedness":
      return "[0,1]";
    case "perplexity":
      return "[1,∞]";
    case "entropy":
      return "[0,∞]";
    default:
      return "";
  }
}

function getMetricTooltip(metricName) {
  switch (metricName.toLowerCase()) {
    case "coherence":
      return "Evaluates the quality of topics in topic models. Higher coherence means more interpretable topics.";
    case "perplexity":
      return "Measures uncertainty in a language model. Lower perplexity indicates a better model.";
    case "bleu":
      return "Evaluates text similarity (precision-focused). Higher BLEU scores indicate closer match to reference text.";
    case "rouge_1":
    case "rouge_2":
    case "rouge_l":
      return "Evaluates text similarity (recall-focused). Higher ROUGE scores indicate closer match to reference text.";
    case "entropy":
      return "Measures the diversity or uncertainty in text. Higher entropy can indicate diversity; lower entropy can indicate more certainty. The optimal value depends on the use case.";
    case "groundedness":
      return "Measures how well the generated text aligns with known facts or provided sources. Higher groundedness is better.";
    default:
      return "";
  }
}

export function ModelDetailDrawer({ open, onClose, data }) {
  const { model_name, metrics } = data || {};
  const entries = metrics
  ? Object.entries(metrics)
  : [];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={model_name ? getBusinessModelName(model_name) : "Model Metrics"}
      width={500}
    >
      {data?.evaluation_type === "fine_tuning_fallback" && (
 <div style={{ marginBottom: 16 }}>
 <Text type="secondary">
 Fine-tuning Metrics: These metrics are from the matching fine-tuned model,
 not a deployment-specific evaluation.
 </Text>
 </div>
 )}
 
{data?.evaluation_type === "training_data_smoke_test" && (
  <div style={{ marginBottom: 16 }}>
    <Text type="secondary">
      Evaluation Type: Training-data Smoke Test
    </Text>
  </div>
)}
{entries.length === 0 ? (
        <Empty
  description={
    data?.status === "pending"
      ? "Evaluation Pending"
      : data?.status === "not_applicable"
      ? "Evaluation Not Applicable"
      : data?.status === "request_error"
      ? "Unable to load evaluation"
      : data?.status === "failed"
      ? "Evaluation Failed"
      : data?.status === "loading"
      ? "Loading Evaluation..."
      : data?.status === "not_found"
      ? "Evaluation Record Not Found"
      : "No metrics available"
  }
/>
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "1.3fr 1fr 0.9fr 36px",
              gap: 8,
              padding: "0 12px",
              fontWeight: 700,
              fontSize: 12,
            }}
          >
            <span>Model Metrics</span>
            <span>Metrics Value</span>
            <span>Typical Range</span>
            <span />
          </div>
          {entries.map(([metricName, value]) => (
            <Card key={metricName} size="small" style={{ borderColor: "rgba(30, 73, 226, 0.3)" }}>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "1.3fr 1fr 0.9fr 36px",
                  gap: 8,
                  alignItems: "center",
                }}
              >
                <div>
                  <Text strong>
                    {metricName === "bleu"
                      ? "BLEU"
                      : metricName === "rouge_1"
                        ? "ROUGE-1"
                        : metricName.charAt(0).toUpperCase() + metricName.slice(1)}
                  </Text>
                  <div style={{ fontSize: 11, color: "var(--kortex-text-muted)" }}>
                    {getMetricDescription(metricName)}
                  </div>
                </div>
                <Text strong style={{ color: "var(--kpmg-royal)" }}>
                  {value !== undefined ? formatSmallNumber(value, 4) : "N/A"}
                </Text>
                <Text strong style={{ color: "var(--kpmg-royal)" }}>
                  {getMetricRange(metricName)}
                </Text>
                <InfoTooltipIcon message={getMetricTooltip(metricName)} />
              </div>
            </Card>
          ))}
        </Space>
      )}
    </Drawer>
  );
}
