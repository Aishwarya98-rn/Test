import { getBusinessModelName } from "@/utils/businessModelNames";
import React, { useId, useEffect, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Col, Row, Select, Space, Tag, Typography } from "antd";
import { deployedTable } from "@/api/apiService";
import { useKortexTheme } from "@/theme/ThemeContext";
import { getSemanticChartPalette } from "@/theme/chartPalette";
import { AnimatedChartCard } from "@/components/organisms/AnimatedChartCard";

// Format only dates that explicitly carry a year; never invent one.
const formatKortexMonthYear = (value) => {
  if (value == null) return "";
  const text = String(value).trim();
  const iso = text.match(/^(\d{4})-(\d{1,2})(?:-\d{1,2})?$/);
  if (iso) {
    const month = Number(iso[2]);
    if (month >= 1 && month <= 12) {
      const shortMonth = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][month - 1];
      return `${shortMonth}'${iso[1].slice(-2)}`;
    }
  }
  const named = text.match(/^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[\s'/-]+(\d{2}|\d{4})$/i);
  if (named) {
    const month = named[1].slice(0, 3);
    return `${month[0].toUpperCase()}${month.slice(1).toLowerCase()}'${named[2].slice(-2)}`;
  }
  return text;
};


const { Title, Text } = Typography;

const LABELS = ["January", "February", "March", "April", "May", "June", "July"];

const METRIC_DESCRIPTIONS = {
 "Perplexity": "Measures how well a language model predicts text. Lower values generally indicate better predictive performance.",
 "BLEU Score": "Measures similarity between generated text and reference text using n-gram precision. Higher scores indicate closer matches.",
 "Entropy": "Measures uncertainty in a probability distribution. Higher values indicate greater uncertainty.",
 "Coherence": "Measures how logically and consistently generated text flows. Higher scores indicate better coherence.",
 "Groundedness": "Measures how well generated responses are supported by source information. Higher scores indicate stronger grounding.",
 "ROUGE Score": "Measures overlap between generated text and reference text, commonly used for summarization evaluation. Higher scores indicate greater overlap.",
};


function SingleMetricChart({ title, tooltip, higherIsBetter, rows, isDark }) {
  const uid = useId().replace(/:/g, "");
  const [chartMode, setChartMode] = useState("grouped");
  const [hiddenSeries, setHiddenSeries] = useState({});
  const palette = getSemanticChartPalette(isDark);

  const refColor = palette.series[1];
  const curColor = palette.series[0];

  const toggleSeries = (entry) => {
    const key = entry?.dataKey;
    if (!key) return;
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const latestRow = rows[rows.length - 1] || {};
  const refVal = Number(latestRow["Reference Metric"] ?? 0);
  const curVal = Number(latestRow["Current Metric"] ?? 0);
  const deltaPct = refVal !== 0 ? ((curVal - refVal) / Math.abs(refVal)) * 100 : 0;
  const isPositiveShift = higherIsBetter ? curVal >= refVal : curVal <= refVal;

  const refGradId = `refGrad-${uid}`;
  const curGradId = `curGrad-${uid}`;

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    borderRadius: 8,
    color: palette.tooltipText,
    boxShadow: "0 8px 20px rgba(15, 23, 42, 0.14)",
  };

  return (
    <AnimatedChartCard
      title={title}
 tooltip={tooltip}
      exportName={`metric-${title}`}
      exportData={rows}
      mode={chartMode}
      onModeChange={setChartMode}
      cardProps={{
        size: "small",
        styles: { header: { padding: "6px 12px" }, body: { padding: "8px 12px" } },
      }}
      headerExtra={
        <Tag
          color={Math.abs(deltaPct) < 0.01 ? "default" : isPositiveShift ? "success" : "warning"}
          style={{ marginInlineEnd: 0, fontVariantNumeric: "tabular-nums" }}
        >
          {deltaPct > 0 ? "+" : ""}
          {deltaPct.toFixed(1)}% vs ref
        </Tag>
      }
      modeOptions={[
        { label: "Grouped", value: "grouped" },
        { label: "Stacked", value: "stacked" },
        { label: "Area", value: "area" },
      ]}
    >
      {({ isExpanded }) => (
        <div style={{ width: "100%", height: isExpanded ? 440 : 215 }}>
          <ResponsiveContainer width="100%" height="100%">
            {chartMode === "area" ? (
              <AreaChart data={rows} margin={{ top: 12, right: 20, left: 24, bottom: 28 }}>
                <defs>
                  <linearGradient id={refGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={refColor} stopOpacity={0.35} />
                    <stop offset="95%" stopColor={refColor} stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient id={curGradId} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={curColor} stopOpacity={0.42} />
                    <stop offset="95%" stopColor={curColor} stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
                <XAxis dataKey="Period" tickFormatter={formatKortexMonthYear} tick={{ fill: palette.axisText, fontSize: 11 }} label={{ value: "Time Period", position: "insideBottom", offset: -8, fill: palette.axisText, fontSize: 11 }} />
                <YAxis tick={{ fill: palette.axisText, fontSize: 11 }} label={{ value: "Metric value", angle: -90, position: "insideLeft", fill: palette.axisText, fontSize: 11 }} />
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Legend
                  verticalAlign="top"
                  onClick={toggleSeries}
                  wrapperStyle={{ cursor: "pointer", fontSize: 11.5, paddingBottom: 4 }}
                />
                <Area
                  type="monotone"
                  dataKey="Reference Metric"
                  stroke={refColor}
                  strokeWidth={2}
                  strokeDasharray="4 4"
                  fill={`url(#${refGradId})`}
                  hide={Boolean(hiddenSeries["Reference Metric"])}
                  isAnimationActive
                  animationDuration={850}
                />
                <Area
                  type="monotone"
                  dataKey="Current Metric"
                  stroke={curColor}
                  strokeWidth={2.5}
                  fill={`url(#${curGradId})`}
                  hide={Boolean(hiddenSeries["Current Metric"])}
                  isAnimationActive
                  animationDuration={950}
                />
              </AreaChart>
            ) : (
              <BarChart data={rows} margin={{ top: 12, right: 20, left: 24, bottom: 28 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
                <XAxis dataKey="Period" tickFormatter={formatKortexMonthYear} tick={{ fill: palette.axisText, fontSize: 11 }} label={{ value: "Time Period", position: "insideBottom", offset: -8, fill: palette.axisText, fontSize: 11 }} />
                <YAxis tick={{ fill: palette.axisText, fontSize: 11 }} label={{ value: "Metric value", angle: -90, position: "insideLeft", fill: palette.axisText, fontSize: 11 }} />
                <RechartsTooltip contentStyle={tooltipStyle} />
                <Legend
                  verticalAlign="top"
                  onClick={toggleSeries}
                  wrapperStyle={{ cursor: "pointer", fontSize: 11.5, paddingBottom: 4 }}
                />
                <Bar
                  dataKey="Reference Metric"
                  fill={refColor}
                  stackId={chartMode === "stacked" ? "drift" : undefined}
                  radius={chartMode === "stacked" ? [0, 0, 0, 0] : [4, 4, 0, 0]}
                  hide={Boolean(hiddenSeries["Reference Metric"])}
                  isAnimationActive
                  animationDuration={800}
                />
                <Bar
                  dataKey="Current Metric"
                  fill={curColor}
                  stackId={chartMode === "stacked" ? "drift" : undefined}
                  radius={[4, 4, 0, 0]}
                  hide={Boolean(hiddenSeries["Current Metric"])}
                  isAnimationActive
                  animationDuration={900}
                />
              </BarChart>
            )}
          </ResponsiveContainer>
        </div>
      )}
    </AnimatedChartCard>
  );
}

export function MetricDashboardCharts() {
  const { isDark } = useKortexTheme();
  const [selectedModel, setSelectedModel] = useState("Test_Marketing_model");
  const [modelList, setModelList] = useState([]);
  const [modelToggle, setModelToggle] = useState(false);

  useEffect(() => {
    deployedTable()
      .then((res) => setModelList(res.data?.Result || []))
      .catch(() => setModelList([]));
  }, []);

  const buildRows = (refData, curData) =>
    LABELS.map((period, idx) => ({
      Period: period,
      "Reference Metric": refData[idx],
      "Current Metric": curData[idx],
    }));

  const charts = [
    {
      title: "Perplexity",
      higherIsBetter: false,
      rows: buildRows(
        modelToggle ? [65, 59, 80, 81, 56, 55, 40] : [59, 65, 81, 80, 40, 56, 55],
        modelToggle ? [28, 48, 40, 19, 86, 27, 90] : [30, 50, 60, 17, 87, 26, 93]
      ),
    },
    {
      title: "BLEU Score",
      higherIsBetter: true,
      rows: buildRows(
        modelToggle ? [0.5, 0.3, 0.45, 0.48, 0.45, 0.23, 0.34] : [0.6, 0.4, 0.5, 0.46, 0.2, 0.1, 0.1],
        [0.28, 0.5, 0.5, 0.24, 0.48, 0.48, 0.78]
      ),
    },
    {
      title: "Entropy",
      higherIsBetter: false,
      rows: buildRows(
        modelToggle ? [29, 49, 41, 18, 84, 23, 89] : [28, 48, 40, 19, 86, 27, 90],
        modelToggle ? [65, 58, 79, 80, 55, 54, 39] : [65, 59, 80, 81, 56, 55, 40]
      ),
    },
    {
      title: "Coherence",
      higherIsBetter: true,
      rows: buildRows([0.3, 0.4, 0.2, 0.46, 0.3, 0.1, 0.1], [0.28, 0.5, 0.4, 0.24, 0.28, 0.3, 0.78]),
    },
    {
      title: "Groundedness",
      higherIsBetter: true,
      rows: buildRows([0.5, 0.4, 0.6, 0.46, 0.6, 0.7, 0.4], [0.28, 0.5, 0.2, 0.24, 0.28, 0.2, 0.59]),
    },
    {
      title: "ROUGE Score",
      higherIsBetter: true,
      rows: buildRows([0.4, 0.6, 0.65, 0.7, 0.6, 0.8, 0.4], [0.3, 0.3, 0.25, 0.24, 0.28, 0.2, 0.59]),
    },
  ];

  return (
    <div>
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          flexWrap: "wrap",
          gap: 10,
          marginBottom: 10,
        }}
      >
        <Space size={8} align="baseline" wrap>
          <Title level={5} style={{ margin: 0 }}>
            LLMOPS Metric Dashboard
          </Title>
          <Text type="secondary" style={{ fontSize: 12 }}>
            Aligned with Executive Overview telemetry palette
          </Text>
        </Space>
        <Space size={8}>
          <Text strong style={{ fontSize: 12.5 }}>
            Model:
          </Text>
          <Select
            size="small"
            style={{ width: 220 }}
            value={selectedModel}
            onChange={(val) => {
              setSelectedModel(val);
              setModelToggle((prev) => !prev);
            }}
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
        </Space>
      </div>

      <Row gutter={[12, 12]}>
        {charts.map((chart) => (
          <Col xs={24} lg={12} key={chart.title}>
            <SingleMetricChart
              title={chart.title}
 tooltip={METRIC_DESCRIPTIONS[chart.title]}
              higherIsBetter={chart.higherIsBetter}
              rows={chart.rows}
              isDark={isDark}
            />
          </Col>
        ))}
      </Row>
    </div>
  );
}
