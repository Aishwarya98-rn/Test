import React, { useEffect, useMemo, useState } from "react";
import { Alert, Button, Card, Col, Row, Select, Space, Table, Tag, Tooltip, Typography } from "antd";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import axios from "axios";
import { API_ENDPOINTS } from "@/api/endpoints";
import { useKortexTheme } from "@/theme/ThemeContext";
import { getSemanticChartPalette } from "@/theme/chartPalette";
import { AnimatedChartCard } from "@/components/organisms/AnimatedChartCard";

const { Text, Title } = Typography;

const getStatusColors = (palette) => ({
  improvement: palette.positive,
  regression: palette.danger,
  unchanged: palette.neutral,
  changed: palette.info,
});

const formatNumber = (value) => {
  if (value === null || value === undefined || !Number.isFinite(Number(value))) return "N/A";
  const n = Number(value);
  return n !== 0 && Math.abs(n) < 0.0001 ? n.toExponential(3) : n.toFixed(4);
};

const formatPercent = (value) => {
 if (value === null || value === undefined || !Number.isFinite(Number(value)))
  return "N/A";
 const n = Number(value);
 if (n === 0) return "0.00%";
 if (Math.abs(n) < 0.005) return "<0.01%";
 return `${n > 0 ? "+" : ""}${n.toFixed(2)}%`;
};

const formatHyperparameter = (value) => {
 if (value === null || value === undefined) return "N/A";
 if (typeof value === "number" && Number.isFinite(value))
  return Number(value.toPrecision(6)).toString();
 return String(value);
};

const formatLabel = (name) => name.replace(/_/g, " ");


const metricInfo = {
 perplexity: "Measures how well the model predicts evaluation text. Lower is better.",
 coherence: "Measures logical consistency of generated text. Higher is preferred under the configured scoring rule.",
 entropy: "Measures prediction uncertainty. Neither higher nor lower is automatically better.",
 groundedness: "Measures how well responses are supported by source information. Performance direction is not configured.",
};

const statusLabel = (status) => ({
 improvement: "Improvement",
 regression: "Regression",
 changed: "Neutral Variation",
 unchanged: "Stable",
})[status] || "Requires Review";


const explainMetric = (name, metric) => {
 const change = formatPercent(metric.percentage_change);
 const delta = Number(metric.delta);

 if (metric.status === "unchanged")
  return "Remained stable at the recorded precision.";

 if (name === "perplexity") {
  return delta < 0
   ? `Decreased by ${formatPercent(Math.abs(metric.percentage_change))}, indicating more favorable text prediction performance.`
   : `Increased by ${change}, indicating less favorable text prediction performance.`;
 }

 if (name === "coherence") {
  return delta > 0
   ? `Increased by ${change}, indicating improved coherence under the configured scoring rule.`
   : `Decreased by ${formatPercent(Math.abs(metric.percentage_change))}, indicating reduced coherence under the configured scoring rule.`;
 }

 if (name === "entropy")
  return `Prediction uncertainty varied by ${formatPercent(Math.abs(metric.percentage_change))}. This does not independently indicate better or worse performance.`;

 if (metric.status === "improvement")
  return `Favorable metric movement (${change}).`;

 if (metric.status === "regression")
  return `Unfavorable metric movement (${change}).`;

 return `Neutral variation (${change}); performance impact is not established.`;
};

export function DriftAnalyzer() {
  const { isDark } = useKortexTheme();
  const [models, setModels] = useState([]);
  const [base, setBase] = useState("");
  const [referenceKey, setReferenceKey] = useState("");
  const [comparedKey, setComparedKey] = useState("");
  const [result, setResult] = useState(null);
  const [loadingModels, setLoadingModels] = useState(false);
  const [loadingComparison, setLoadingComparison] = useState(false);
  const [error, setError] = useState("");

  const modelKey = (m) => JSON.stringify([m.userid, m.finetuned_model]);
  const baseModels = useMemo(() => [...new Set(models.map((m) => m.base_model))].sort(), [models]);
  const versions = useMemo(() => models.filter((m) => m.base_model === base && m.has_metrics), [models, base]);
  const reference = versions.find((m) => modelKey(m) === referenceKey);

 const compatibilityFields = [
   "llmmodel",
   "finetune_file",
   "input_column",
   "output_column",
 ];

 const compatibleVersions = reference
   ? versions.filter(
       (m) =>
         modelKey(m) !== referenceKey &&
         compatibilityFields.every(
           (field) => m[field] === reference[field]
         )
     )
   : [];

 const compared = compatibleVersions.find(
   (m) => modelKey(m) === comparedKey
 );

  const driftPost = (url, payload = {}) => {
    const token = window.localStorage.getItem("token");
    if (!token) throw new Error("Please sign in again.");
    return axios.post(url, payload, {
      headers: { Authorization: `Bearer ${token}` },
    });
  };

  useEffect(() => {
    let active = true;
    setLoadingModels(true);
    Promise.resolve()
      .then(() => driftPost(`${API_ENDPOINTS.CALCULATE_DRIFT.replace(/\/calc_drift$/, "")}/drift/models`))
      .then((res) => {
        if (active) setModels(Array.isArray(res.data?.models) ? res.data.models : []);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.error || err.message || "Unable to load Drift models.");
      })
      .finally(() => {
        if (active) setLoadingModels(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleBase = (value) => {
    setBase(value || "");
    setReferenceKey("");
    setComparedKey("");
    setResult(null);
    setError("");
  };

  const handleCompare = async () => {
    setResult(null);
    setError("");
    if (!reference || !compared || referenceKey === comparedKey) {
      setError("Select two different fine-tuned model records.");
      return;
    }
    setLoadingComparison(true);
    try {
      const res = await driftPost(API_ENDPOINTS.CALCULATE_DRIFT, {
        reference: { userid: reference.userid, finetuned_model: reference.finetuned_model },
        compared: { userid: compared.userid, finetuned_model: compared.finetuned_model },
      });
      setResult(res.data);
    } catch (err) {
      setError(err.response?.data?.error || err.message || "Unable to calculate model differences.");
    } finally {
      setLoadingComparison(false);
    }
  };

  const entries = useMemo(() => Object.entries(result?.metrics || {}), [result]);
  const changes = Object.entries(result?.hyperparameter_changes || {});
  const chartEntries = useMemo(
    () =>
      entries
        .filter(([, m]) => m.percentage_change !== null && Number.isFinite(m.percentage_change))
        .map(([name, m]) => ({
          metric: formatLabel(name),
          percentage_change: Number(m.percentage_change),
          reference: m.reference,
          compared: m.compared,
          delta: m.delta,
          status: m.status,
        })),
    [entries]
  );

  const palette = getSemanticChartPalette(isDark);
  const statusColors = getStatusColors(palette);
  const textColor = palette.axisText;
  const gridColor = palette.gridLine;

  const columns = [
    {
 title: "Metric",
 dataIndex: "metric",
 key: "metric",
 render: (v) => (
  <Space size={6}>
   <Text>{formatLabel(v)}</Text>
   {metricInfo[v] && (
    <Tooltip title={metricInfo[v]}>
     <Text type="secondary" style={{ cursor: "help" }}>ⓘ</Text>
    </Tooltip>
   )}
  </Space>
 ),
 },
    { title: "Reference", dataIndex: "reference", key: "reference", render: formatNumber },
    { title: "Compared", dataIndex: "compared", key: "compared", render: formatNumber },
    { title: "Delta", dataIndex: "delta", key: "delta", render: formatNumber },
    { title: "Change", dataIndex: "percentage_change", key: "percentage_change", render: formatPercent },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status) => (
        <Tag color={status === "improvement" ? "success" : status === "regression" ? "error" : status === "unchanged" ? "default" : "processing"}>
          {statusLabel(status)}
        </Tag>
      ),
    },
  
 {
 title: "Interpretation",
 key: "interpretation",
 render: (_, record) => explainMetric(record.metric, record),
 },
 ];

  return (
    <Space direction="vertical" style={{ width: "100%" }} size={20}>
      <Title level={4} style={{ margin: 0 }}>Model Drift Analysis</Title>

      <Card>
        <Row gutter={[16, 16]}>
          <Col xs={24} md={8}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>Base Model</Text>
            <Select
              style={{ width: "100%" }}
              placeholder="Select Base Model"
              value={base || undefined}
              loading={loadingModels}
              allowClear
              onChange={handleBase}
              options={baseModels.map((name) => ({ value: name, label: name }))}
            />
          </Col>
          <Col xs={24} md={8}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>Reference Version</Text>
            <Select
              style={{ width: "100%" }}
              placeholder="Select Reference"
              value={referenceKey || undefined}
              disabled={!base || loadingModels}
              onChange={(val) => {
                setReferenceKey(val);
                setComparedKey("");
                setResult(null);
              }}
              options={versions.map((m) => ({
                value: modelKey(m),
                label: `${m.finetuned_model} (Owner ${m.userid})`,
              }))}
            />
          </Col>
          <Col xs={24} md={8}>
            <Text strong style={{ display: "block", marginBottom: 6 }}>Compared Version</Text>
            <Select
              style={{ width: "100%" }}
              placeholder="Select Compared"
              value={comparedKey || undefined}
              disabled={!reference || loadingModels}
              onChange={(val) => {
                setComparedKey(val);
                setResult(null);
              }}
              options={compatibleVersions.map((m) => ({
                  value: modelKey(m),
                  label: `${m.finetuned_model} (Owner ${m.userid})`,
                }))}
            />
          </Col>
        </Row>

        <div style={{ marginTop: 16 }}>
          <Button
            type="primary"
            onClick={handleCompare}
            loading={loadingComparison}
            disabled={loadingModels || !reference || !compared}
          >
            {loadingComparison ? "Comparing..." : "Compare"}
          </Button>
        </div>

        {error && <Alert type="error" message={error} showIcon style={{ marginTop: 16 }} />}
      </Card>

      {result && (
        <>
          <AnimatedChartCard
            title="Metric Change Visualization"
            exportName={`drift-${base || "comparison"}`}
            exportData={chartEntries}
          >
            {({ isExpanded }) =>
              chartEntries.length > 0 ? (
                <div style={{ height: isExpanded ? 460 : Math.max(260, chartEntries.length * 52) }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartEntries}
                      layout="vertical"
                      margin={{ top: 10, right: 32, left: 20, bottom: 16 }}
                    >
                      <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                      <XAxis
                        type="number"
                        tick={{ fill: textColor, fontSize: 12 }}
                        label={{
                          value: "Percentage change (%)",
                          position: "insideBottom",
                          offset: -6,
                          fill: textColor,
                          fontSize: 12,
                        }}
                      />
                      <YAxis
                        type="category"
                        dataKey="metric"
                        width={155}
                        tick={{ fill: textColor, fontSize: 12 }}
                        label={{
                          value: "Metric",
                          angle: -90,
                          position: "insideLeft",
                          fill: textColor,
                          fontSize: 11,
                        }}
                      />
                      <ReferenceLine x={0} stroke={textColor} strokeDasharray="3 3" />
                      <RechartsTooltip
                        content={({ active, payload }) => {
                          if (!active || !payload?.length) return null;
                          const item = payload[0].payload;
                          return (
                            <div
                              style={{
                                backgroundColor: isDark ? "#0F172A" : "#FFFFFF",
                                border: `1px solid ${isDark ? "#334155" : "#CBD5E1"}`,
                                borderRadius: 10,
                                padding: "10px 12px",
                                color: isDark ? "#F1F5F9" : "#0F172A",
                                fontSize: 12,
                              }}
                            >
                              <div style={{ fontWeight: 700, marginBottom: 4 }}>{item.metric}</div>
                              <div>Reference: {formatNumber(item.reference)}</div>
                              <div>Compared: {formatNumber(item.compared)}</div>
                              <div>Delta: {formatNumber(item.delta)}</div>
                              <div>Change: {formatPercent(item.percentage_change)}</div>
 <div>Status: {statusLabel(item.status)}</div>
 <div>{explainMetric(item.metric.replace(/ /g, "_"), item)}</div>
                            </div>
                          );
                        }}
                      />
                      <Bar
                        dataKey="percentage_change"
                        name="Metric change (%)"
                        radius={[0, 6, 6, 0]}
                        isAnimationActive
                        animationDuration={850}
                      >
                        {chartEntries.map((entry) => (
                          <Cell
                            key={entry.metric}
                            fill={statusColors[entry.status] || statusColors.changed}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <Text type="secondary">No percentage changes available.</Text>
              )
            }
          </AnimatedChartCard>

          <Card title="Drift Scorecard">
            <Table
              rowKey="metric"
              columns={columns}
              pagination={false}
              dataSource={entries.map(([name, metric]) => ({
                metric: name,
                ...metric,
              }))}
            />
          </Card>

          <Card title="Hyperparameter Differences">
            {changes.length > 0 ? (
              <Space direction="vertical">
                {changes.map(([name, values]) => (
                  <Text key={name}>
                    <strong>{formatLabel(name)}:</strong> {formatHyperparameter(values.reference)} → {formatHyperparameter(values.compared)}
                  </Text>
                ))}
              </Space>
            ) : (
              <Text type="secondary">No Hyperparameter Changes Detected</Text>
            )}
          </Card>

          <Card title="Automated Drift Summary">
 {(() => {
  const metrics = result.metrics || {};
  const directional = Object.entries(metrics).filter(
   ([, m]) => ["improvement", "regression"].includes(m.status)
  );
  const regressions = directional.filter(([, m]) => m.status === "regression");
  const improvements = directional.filter(([, m]) => m.status === "improvement");

  const perplexity = metrics.perplexity;
  const coherence = metrics.coherence;
  const groundedness = metrics.groundedness;
  const entropy = metrics.entropy;

  const assessment = regressions.length && improvements.length
   ? "Mixed Performance Results"
   : regressions.length
    ? "Performance Regression Detected"
    : improvements.length
     ? "Performance Improvement Detected"
     : "No Clear Performance Trend";

  const assessmentColor = regressions.length
   ? statusColors.regression
   : improvements.length
    ? statusColors.improvement
    : statusColors.unchanged;

  const insights = [];

  // Interpret predictive performance and coherence together.
  if (perplexity && coherence) {
   if (perplexity.status === "improvement" &&
       coherence.status === "improvement") {
    insights.push({
     title: "Predictive Performance and Coherence",
     text: "Lower perplexity and higher coherence indicate improvements in predictive performance and response coherence under the configured evaluation methods.",
    });
   } else if (perplexity.status === "regression" &&
              coherence.status === "regression") {
    insights.push({
     title: "Predictive Performance and Coherence",
     text: "Higher perplexity and lower coherence indicate a decline in predictive performance and response coherence under the configured evaluation methods.",
    });
   } else if (
    ["improvement", "regression"].includes(perplexity.status) &&
    ["improvement", "regression"].includes(coherence.status)
   ) {
    insights.push({
     title: "Mixed Quality Signals",
     text: perplexity.status === "improvement"
      ? "Text prediction improved, but coherence declined. The trade-off should be evaluated before selecting this model."
      : "Coherence improved, but text prediction performance declined. Further evaluation is recommended.",
    });
   }
  }

  // Cover directional metrics not already explained.
  const covered = insights.length && perplexity && coherence
   ? ["perplexity", "coherence"]
   : [];

  const remaining = directional.filter(([name]) => !covered.includes(name));

  if (remaining.length) {
   const favorable = remaining.filter(([, m]) => m.status === "improvement");
   const unfavorable = remaining.filter(([, m]) => m.status === "regression");

   const parts = [];
   if (favorable.length)
    parts.push(`${favorable.map(([n]) => formatLabel(n)).join(", ")} showed performance improvement`);
   if (unfavorable.length)
    parts.push(`${unfavorable.map(([n]) => formatLabel(n)).join(", ")} showed performance decline`);

   insights.push({
    title: "Additional Performance Signals",
    text: parts.join(", while ") + ".",
   });
  }

  // Explain neutral and stable metrics without repeating the scorecard.
  if (groundedness?.status === "unchanged" &&
      entropy?.status === "changed") {
   insights.push({
    title: "Grounding and Prediction Uncertainty",
    text: "Groundedness remained stable, while entropy showed variation without an established impact on model quality.",
   });
  } else {
   if (groundedness?.status === "unchanged") {
    insights.push({
     title: "Grounding Quality",
     text: "No difference in groundedness was observed at recorded precision.",
    });
   }
   if (entropy?.status === "changed") {
    insights.push({
     title: "Prediction Uncertainty",
     text: "Entropy varied, without an established positive or negative performance implication.",
    });
   }
  }

  if (!insights.length) {
   insights.push({
    title: "Evaluation Overview",
    text: "The available metrics do not establish a clear performance improvement or regression.",
   });
  }

  // Training observations based on actual configuration differences.
  const trainingNotes = [];

  const epochs = result.hyperparameter_changes?.epoch;
  const batch = result.hyperparameter_changes?.batch_size;
  const lr = result.hyperparameter_changes?.learning_rate;

  if (epochs && Number.isFinite(Number(epochs.reference)) &&
      Number.isFinite(Number(epochs.compared))) {
   const direction = Number(epochs.compared) > Number(epochs.reference)
    ? "more" : "fewer";
   trainingNotes.push(`The compared model was trained with ${direction} epochs`);
  }

  if (batch && Number.isFinite(Number(batch.reference)) &&
      Number.isFinite(Number(batch.compared))) {
   const direction = Number(batch.compared) > Number(batch.reference)
    ? "larger" : "smaller";
   trainingNotes.push(`a ${direction} batch size`);
  }

  if (lr && Number.isFinite(Number(lr.reference)) &&
      Number.isFinite(Number(lr.compared))) {
   const a = Number(lr.reference);
   const b = Number(lr.compared);
   const relative = Math.abs(b - a) / Math.max(Math.abs(a), Math.abs(b), 1e-12);

   if (relative > 1e-6) {
    trainingNotes.push(
     `a ${b > a ? "higher" : "lower"} learning rate`
    );
   }
  }

  const trainingText = trainingNotes.length
   ? trainingNotes.map((part, index) =>
      index === 0 ? part : part.charAt(0).toLowerCase() + part.slice(1)
     ).join(", ") +
     ". These configuration differences may influence training outcomes, but their individual effects cannot be determined from this comparison."
   : "No material training configuration differences were identified from the available comparison.";

  const recommendation = regressions.length
   ? "Review the metrics showing performance regression and validate the results before considering model promotion."
   : improvements.length
    ? "The compared model shows promising results. Validate performance on representative test data and confirm comparable evaluation conditions before promotion."
    : "Additional evaluation is recommended before making a model selection decision.";

  return (
   <Space direction="vertical" size={18} style={{ width: "100%" }}>

    <div style={{
     borderLeft: `4px solid ${assessmentColor}`,
     padding: "12px 16px",
     borderRadius: 6,
     background: isDark ? "rgba(148,163,184,0.07)" : "#F8FAFC",
    }}>
     <Text strong style={{ fontSize: 16, color: assessmentColor }}>
      {assessment}
     </Text>
     <div style={{ marginTop: 6 }}>
      <Text>
       {regressions.length
        ? `The comparison identifies ${regressions.length} metric indicating performance regression${regressions.length === 1 ? "" : "s"}.`
        : improvements.length
         ? "The compared model shows favorable performance movement without an identified regression."
         : "The available results do not establish a clear performance advantage."}
      </Text>
     </div>
    </div>

    <div>
     <Text strong style={{ fontSize: 14 }}>Performance Insights</Text>
     <Row gutter={[16, 12]} style={{ marginTop: 10 }}>
      {insights.map((insight, index) => (
       <Col xs={24} md={insights.length === 1 ? 24 : 12} key={index}>
        <div style={{
         padding: "12px 14px",
         height: "100%",
         border: `1px solid ${isDark ? "#334155" : "#E2E8F0"}`,
         borderRadius: 8,
        }}>
         <Text strong>{insight.title}</Text>
         <div style={{ marginTop: 6 }}>
          <Text type="secondary">{insight.text}</Text>
         </div>
        </div>
       </Col>
      ))}
     </Row>
    </div>

    <Row gutter={[16, 16]}>
     <Col xs={24} md={12}>
      <div style={{ padding: "12px 0" }}>
       <Text strong>Training Insight</Text>
       <div style={{ marginTop: 8 }}>
        <Text>{trainingText}</Text>
       </div>
      </div>
     </Col>

     <Col xs={24} md={12}>
      <div style={{
       padding: "12px 14px",
       borderRadius: 8,
       background: isDark ? "rgba(148,163,184,0.07)" : "#F8FAFC",
       height: "100%",
      }}>
       <Text strong>Recommended Next Step</Text>
       <div style={{ marginTop: 8 }}>
        <Text>{recommendation}</Text>
       </div>
      </div>
     </Col>
    </Row>

   </Space>
  );
 })()}
</Card>
        </>
      )}
    </Space>
  );
}
