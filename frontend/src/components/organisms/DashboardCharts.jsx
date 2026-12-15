import React, { useEffect, useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Sector,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Empty } from "antd";
import { getModelSummary } from "@/api/apiService";
import { useKortexTheme } from "@/theme/ThemeContext";
import { getSemanticChartPalette } from "@/theme/chartPalette";
import { getBusinessModelName } from "@/utils/businessModelNames";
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


const MONTH_ORDER = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function getTooltipStyle(palette) {
  return {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    borderRadius: 10,
    color: palette.tooltipText,
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.18)",
  };
}

export function DashboardSummaryBarChart({ user_id }) {
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [rows, setRows] = useState([]);
  const [barMode, setBarMode] = useState("grouped");
  const [hiddenSeries, setHiddenSeries] = useState({});

  useEffect(() => {
    if (!user_id) return;
    getModelSummary()
      .then((res) => {
        const responseData = Array.isArray(res.data) ? res.data : [];
        const formatted = responseData.map((item) => {
          const envCounts = item["Environment Counts"] || {};
          return {
            Function: item["Function Name"] || "Unknown",
            Development: envCounts.DEV || 0,
            UAT: envCounts.UAT || 0,
            Production: envCounts.PROD || 0,
          };
        });
        setRows(formatted);
      })
      .catch(() => {});
  }, [user_id]);

  const toggleSeries = (entry) => {
    const key = entry?.dataKey;
    if (!key) return;
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderChart = ({ isExpanded }) =>
    rows.length > 0 ? (
      <div style={{ width: "100%", height: isExpanded ? 440 : 225 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart
            data={rows}
            layout="vertical"
            margin={{ top: 8, right: 20, left: 10, bottom: 8 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
            <XAxis
              type="number"
              allowDecimals={false}
              tick={{ fill: palette.axisText, fontSize: 12 }}
              label={{
                value: "No. of models",
                position: "insideBottom",
                offset: -2,
                fill: palette.axisText,
                fontSize: 11,
              }}
            />
            <YAxis
              type="category"
              dataKey="Function"
              width={110}
              tick={{ fill: palette.axisText, fontSize: 12 }}
              label={{
                value: "Function",
                angle: -90,
                position: "insideLeft",
                fill: palette.axisText,
                fontSize: 11,
              }}
            />
            <RechartsTooltip contentStyle={getTooltipStyle(palette)} />
            <Legend
              verticalAlign="top"
              onClick={toggleSeries}
              wrapperStyle={{ cursor: "pointer", fontSize: 12, paddingBottom: 6 }}
            />
            <Bar
              dataKey="Development"
              fill={palette.environments.Development}
              stackId={barMode === "stacked" ? "env" : undefined}
              radius={[0, 4, 4, 0]}
              hide={Boolean(hiddenSeries.Development)}
              isAnimationActive
              animationDuration={800}
            />
            <Bar
              dataKey="UAT"
              fill={palette.environments.UAT}
              stackId={barMode === "stacked" ? "env" : undefined}
              radius={[0, 4, 4, 0]}
              hide={Boolean(hiddenSeries.UAT)}
              isAnimationActive
              animationDuration={900}
            />
            <Bar
              dataKey="Production"
              fill={palette.environments.Production}
              stackId={barMode === "stacked" ? "env" : undefined}
              radius={[0, 4, 4, 0]}
              hide={Boolean(hiddenSeries.Production)}
              isAnimationActive
              animationDuration={1000}
            />
          </BarChart>
        </ResponsiveContainer>
      </div>
    ) : (
      <div style={{ height: 225, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No summary data available" />
      </div>
    );

  return (
    <AnimatedChartCard
      bare
      title="Models by Environment"
      exportName="kortex-model-summary"
      exportData={rows}
      mode={barMode}
      onModeChange={setBarMode}
      modeOptions={[
        { label: "Grouped", value: "grouped" },
        { label: "Stacked", value: "stacked" },
      ]}
    >
      {renderChart}
    </AnimatedChartCard>
  );
}

export function DashboardDriftLineChart({ driftData = [] }) {
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [chartMode, setChartMode] = useState("line");
  const [hiddenSeries, setHiddenSeries] = useState({});

  const chartRows = useMemo(() => {
    return MONTH_ORDER.map((month) => {
      const point = { Month: month };
      driftData.forEach((series) => {
        const val = series?.data?.[month];
        if (val !== undefined && val !== null) {
          point[series.name] = val;
        }
      });
      return point;
    });
  }, [driftData]);

  const seriesNames = useMemo(
    () => driftData.map((item) => item.name).filter(Boolean),
    [driftData]
  );

  const toggleSeries = (entry) => {
    const key = entry?.dataKey;
    if (!key) return;
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const renderChart = ({ isExpanded }) => {
    const height = isExpanded ? 440 : 215;
    if (seriesNames.length === 0) {
      return (
        <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No drift trend data" />
        </div>
      );
    }

    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          {chartMode === "area" ? (
            <AreaChart data={chartRows} margin={{ top: 12, right: 20, left: 24, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
              <XAxis dataKey="Month" tickFormatter={formatKortexMonthYear} tick={{ fill: palette.axisText, fontSize: 12 }} label={{ value: "Month", position: "insideBottom", offset: -8, fill: palette.axisText, fontSize: 11 }} />
              <YAxis
                tick={{ fill: palette.axisText, fontSize: 12 }}
                label={{
                  value: "avg cos similarity",
                  angle: -90,
                  position: "insideLeft",
                  fill: palette.axisText,
                  fontSize: 11,
                }}
              />
              <RechartsTooltip contentStyle={getTooltipStyle(palette)} />
              <Legend
                verticalAlign="top"
                onClick={toggleSeries}
                wrapperStyle={{ cursor: "pointer", fontSize: 12, paddingBottom: 6 }}
              />
              {seriesNames.map((name, idx) => {
                const color = palette.series[idx % palette.series.length];
                return (
                  <Area
                    key={name}
                    type="monotone"
                    dataKey={name}
                    name={getBusinessModelName(name)}
                    stroke={color}
                    fill={color}
                    fillOpacity={0.16}
                    strokeWidth={2}
                    hide={Boolean(hiddenSeries[name])}
                    isAnimationActive
                    animationDuration={850}
                  />
                );
              })}
            </AreaChart>
          ) : (
            <LineChart data={chartRows} margin={{ top: 12, right: 20, left: 24, bottom: 28 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
              <XAxis dataKey="Month" tickFormatter={formatKortexMonthYear} tick={{ fill: palette.axisText, fontSize: 12 }} label={{ value: "Month", position: "insideBottom", offset: -8, fill: palette.axisText, fontSize: 11 }} />
              <YAxis
                tick={{ fill: palette.axisText, fontSize: 12 }}
                label={{
                  value: "avg cos similarity",
                  angle: -90,
                  position: "insideLeft",
                  fill: palette.axisText,
                  fontSize: 11,
                }}
              />
              <RechartsTooltip contentStyle={getTooltipStyle(palette)} />
              <Legend
                verticalAlign="top"
                onClick={toggleSeries}
                wrapperStyle={{ cursor: "pointer", fontSize: 12, paddingBottom: 6 }}
              />
              {seriesNames.map((name, idx) => {
                const color = palette.series[idx % palette.series.length];
                return (
                  <Line
                    key={name}
                    type="monotone"
                    dataKey={name}
                    name={getBusinessModelName(name)}
                    stroke={color}
                    strokeWidth={2.4}
                    dot={{ r: 3 }}
                    activeDot={{ r: 6 }}
                    hide={Boolean(hiddenSeries[name])}
                    isAnimationActive
                    animationDuration={850}
                  />
                );
              })}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <AnimatedChartCard
      bare
      title="Model Drift"
      tooltip="It's the average cosine similarity of all inferences in the dataset with actual vs predicted."
      exportName="kortex-model-drift"
      exportData={chartRows}
      mode={chartMode}
      onModeChange={setChartMode}
      modeOptions={[
        { label: "Line", value: "line" },
        { label: "Area", value: "area" },
      ]}
    >
      {renderChart}
    </AnimatedChartCard>
  );
}

const renderActivePieShape = (props) => {
  const {
    cx,
    cy,
    innerRadius,
    outerRadius,
    startAngle,
    endAngle,
    fill,
    payload,
    value,
  } = props;
  return (
    <g>
      <text x={cx} y={cy - 6} textAnchor="middle" fill={fill} fontSize={13} fontWeight={700}>
        {payload.name}
      </text>
      <text x={cx} y={cy + 14} textAnchor="middle" fill={fill} fontSize={12}>
        {value} models
      </text>
      <Sector
        cx={cx}
        cy={cy}
        innerRadius={innerRadius}
        outerRadius={outerRadius + 6}
        startAngle={startAngle}
        endAngle={endAngle}
        fill={fill}
      />
    </g>
  );
};

export function ModelsOptimizedDoughnut({ modelMaturity = {} }) {
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [activeIndex, setActiveIndex] = useState(0);

  const chartRows = useMemo(
    () =>
      Object.entries(modelMaturity || {}).map(([name, value]) => ({
        name,
        value: Number(value) || 0,
      })),
    [modelMaturity]
  );

  const renderChart = ({ isExpanded }) => {
    const height = isExpanded ? 420 : 215;
    if (chartRows.length === 0) {
      return (
        <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No maturity data" />
        </div>
      );
    }

    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={chartRows}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="46%"
              innerRadius={isExpanded ? 92 : 48}
              outerRadius={isExpanded ? 140 : 72}
              paddingAngle={3}
              activeIndex={activeIndex}
              activeShape={renderActivePieShape}
              onMouseEnter={(_, index) => setActiveIndex(index)}
              isAnimationActive
              animationDuration={850}
            >
              {chartRows.map((entry, idx) => (
                <Cell
                  key={entry.name}
                  fill={palette.maturity[idx % palette.maturity.length]}
                />
              ))}
            </Pie>
            <RechartsTooltip
              contentStyle={getTooltipStyle(palette)}
              formatter={(value) => [`${value} models`, "Count"]}
            />
            <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 12 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );
  };

  return (
    <AnimatedChartCard
      bare
      title="Maturity Distribution"
      exportName="kortex-models-optimized"
      exportData={chartRows}
    >
      {renderChart}
    </AnimatedChartCard>
  );
}
