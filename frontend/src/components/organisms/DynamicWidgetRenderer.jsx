import React, { useState } from "react";
import { useNavigate } from "@/utils/navigation";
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
import { Card, Col, Empty, Input, Row, Space, Table, Tag, Typography } from "antd";
import { useKortexTheme } from "@/theme/ThemeContext";
import { getSemanticChartPalette } from "@/theme/chartPalette";
import { RatingDisplay } from "@/components/molecules/RatingDisplay";
import { MetricStatCard } from "@/components/molecules/MetricStatCard";
import { getBusinessModelName } from "@/utils/businessModelNames";

const RISK_TAG_COLORS = {
  HIGH: "error",
  MEDIUM: "warning",
  LOW: "success",
};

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


const { Text } = Typography;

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
        {value}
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

export function DynamicWidgetRenderer({
  widget,
  dataset,
  viewMode = "visual",
  height = 240,
}) {
  const navigate = useNavigate();
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [hiddenSeries, setHiddenSeries] = useState({});
  const [activePieIndex, setActivePieIndex] = useState(0);
  const [tableSearch, setTableSearch] = useState("");
  const [riskFilter, setRiskFilter] = useState("ALL");

  const rows = dataset?.rows || [];
  const tableSourceRows = dataset?.tableRows || rows;
  const pieRows = dataset?.pieRows || [];
  const seriesKeys = dataset?.seriesKeys || [];
  const columns = dataset?.columns || [];
  const categoryKey = dataset?.categoryKey || "name";
  const isTimeCategory = /^(period|month|date|time period)$/i.test(String(categoryKey));
  const formatCategoryTick = (value) => isTimeCategory ? formatKortexMonthYear(value) : value;

  // Axis titles follow the selected widget dataset.
  const categoryTitle =
    dataset?.categoryLabel ||
    categoryKey;

  const valueTitle =
    dataset?.valueLabel ||
    (seriesKeys.length === 1
      ? seriesKeys[0]
      : "Value");

  const axisText = palette.axisText;

  const categoryAxisLabel = {
    value: String(categoryTitle),
    position: "insideBottom",
    offset: -8,
    fill: axisText,
    fontSize: 11,
  };

  const valueAxisLabel = {
    value: String(valueTitle),
    angle: -90,
    position: "insideLeft",
    fill: axisText,
    fontSize: 11,
  };

  const horizontalValueLabel = {
    value: String(valueTitle),
    position: "insideBottom",
    offset: -8,
    fill: axisText,
    fontSize: 11,
  };

  const horizontalCategoryLabel = {
    value: String(categoryTitle),
    angle: -90,
    position: "insideLeft",
    fill: axisText,
    fontSize: 11,
  };

  const effectiveType = viewMode === "table" ? "table" : widget?.chartType || "bar";

  const tooltipStyle = {
    backgroundColor: palette.tooltipBg,
    borderColor: palette.tooltipBorder,
    borderRadius: 10,
    color: palette.tooltipText,
    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.16)",
  };

  const getSeriesColor = (key, idx) => {
    if (palette.environments[key]) return palette.environments[key];
    return palette.series[idx % palette.series.length];
  };

  const toggleSeries = (entry) => {
    const key = entry?.dataKey;
    if (!key) return;
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const enhancedColumns = columns.map((col) => {
    if (col.render) return col;
    if (col.dataIndex === "Risk") {
      return {
        ...col,
        render: (val) => {
          const upper = String(val || "LOW").toUpperCase();
          return <Tag color={RISK_TAG_COLORS[upper] || "default"}>{upper}</Tag>;
        },
      };
    }
    if (col.dataIndex === "Score") {
      return {
        ...col,
        render: (val) => (typeof val === "number" && Number.isFinite(val) ? `${val}%` : "—"),
      };
    }
    return col;
  });

  if (effectiveType === "table") {
    const hasRiskColumn = tableSourceRows.some((r) => typeof r?.Risk === "string");
    const showFilterBar = tableSourceRows.length > 10;
    const normalizedSearch = tableSearch.trim().toLowerCase();
    const filteredTableRows = tableSourceRows.filter((r) => {
      if (hasRiskColumn && riskFilter !== "ALL" && String(r?.Risk || "").toUpperCase() !== riskFilter) {
        return false;
      }
      if (normalizedSearch) {
        const hay = [r?.[categoryKey], r?.Owner, r?.Risk]
          .filter(Boolean)
          .join(" ")
          .toLowerCase();
        if (!hay.includes(normalizedSearch)) return false;
      }
      return true;
    });

    return (
      <div>
        {showFilterBar && (
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 6,
              marginBottom: 8,
            }}
          >
            <Input.Search
              size="small"
              allowClear
              placeholder={`Search ${tableSourceRows.length} items...`}
              value={tableSearch}
              onChange={(e) => setTableSearch(e.target.value)}
              style={{ width: 200 }}
            />
            {hasRiskColumn && (
              <Space size={4} wrap>
                {["ALL", "HIGH", "MEDIUM", "LOW"].map((level) => (
                  <Tag.CheckableTag
                    key={level}
                    checked={riskFilter === level}
                    onChange={() => setRiskFilter(level)}
                  >
                    {level === "ALL" ? `All (${tableSourceRows.length})` : level}
                  </Tag.CheckableTag>
                ))}
              </Space>
            )}
          </div>
        )}
        <Table
          rowKey={(r, i) => r?._rowKey || r?.key || `${r?.[categoryKey] ?? "row"}-${i}`}
          size="small"
          pagination={filteredTableRows.length > 5 ? { pageSize: 5, size: "small" } : false}
          scroll={filteredTableRows.length > 5 ? { x: "max-content", y: height - 34 } : { x: "max-content" }}
          columns={enhancedColumns}
          dataSource={filteredTableRows}
          locale={{ emptyText: "No data available for selected filters" }}
        />
      </div>
    );
  }

  if (effectiveType === "cards" && Array.isArray(dataset?.rawCards)) {
    if (dataset.rawCards.length === 0) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No matching models" />;
    }
    return (
      <div
        style={{
          maxHeight: height,
          overflowY: "auto",
          display: "flex",
          flexDirection: "column",
          gap: 6,
          paddingRight: 2,
        }}
      >
        {dataset.rawCards.map((item, idx) => (
          <Card
            key={`${item.model_name}-${idx}`}
            size="small"
            onClick={() => {
              if (item.model_name) {
                navigate(`/feedback?name=${encodeURIComponent(item.model_name)}`);
              }
            }}
            role="link"
            tabIndex={0}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                navigate(`/feedback?name=${encodeURIComponent(item.model_name)}`);
              }
            }}
            style={{ cursor: "pointer" }}
            styles={{ body: { padding: "7px 10px" } }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <div style={{ minWidth: 0 }}>
                <Text strong ellipsis style={{ display: "block", maxWidth: 190, fontSize: 12.5 }}>
                  {getBusinessModelName(item.model_name)}
                </Text>
                <RatingDisplay value={item.feedback} showNumeric={false} />
              </div>
              <div style={{ textAlign: "right", fontSize: 11.5, lineHeight: 1.35 }}>
                <div>
                  Function: <strong>{item.function || "-"}</strong>
                </div>
                <div>
                  Owner: <strong>{item.model_created_by || "-"}</strong>
                </div>
              </div>
            </div>
          </Card>
        ))}
      </div>
    );
  }

  if (effectiveType === "kpi") {
    if (Array.isArray(dataset?.kpiStats) && dataset.kpiStats.length > 0) {
      return (
        <Row gutter={[12, 12]}>
          {dataset.kpiStats.map((stat) => (
            <Col
              xs={24}
              sm={dataset.kpiStats.length === 1 ? 24 : 12}
              md={dataset.kpiStats.length >= 3 ? 8 : 12}
              key={stat.label}
            >
              <MetricStatCard
                label={stat.label}
                value={stat.value}
                accentColor={stat.color}
                helper={stat.helper}
                onClick={stat.href ? () => navigate(stat.href) : undefined}
              />
            </Col>
          ))}
        </Row>
      );
    }
    if (rows.length === 0) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No KPI data available" />;
    }
    const metricStats = seriesKeys.map((key, idx) => {
      const vals = rows
        .map((r) => (r[key] === null || r[key] === undefined ? NaN : Number(r[key])))
        .filter((n) => Number.isFinite(n));
      const sum = vals.reduce((a, b) => a + b, 0);
      const isAvg =
        widget?.sourceId === "model_drift" ||
        key === "Rating" ||
        key === "Usage" ||
        key === "Score";
      const displayVal = isAvg
        ? vals.length > 0
          ? (sum / vals.length).toFixed(2)
          : "0"
        : sum.toLocaleString();
      return {
        label: isAvg ? `Avg ${key}` : `Total ${key}`,
        value: displayVal,
        color: getSeriesColor(key, idx),
        helper: `Across ${rows.length} ${dataset.categoryLabel?.toLowerCase() || "items"}`,
      };
    });

    return (
      <Row gutter={[12, 12]}>
        {metricStats.map((stat) => (
          <Col xs={24} sm={metricStats.length === 1 ? 24 : 12} md={metricStats.length >= 3 ? 8 : 12} key={stat.label}>
            <MetricStatCard
              label={stat.label}
              value={stat.value}
              accentColor={stat.color}
              helper={stat.helper}
            />
          </Col>
        ))}
      </Row>
    );
  }

  if (effectiveType === "pie") {
    const validPie = (pieRows.length > 0 ? pieRows : rows).filter(
      (r) => (Number(r.value ?? r[seriesKeys[0]]) || 0) > 0
    );
    if (validPie.length === 0) {
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No distribution data" />;
    }
    const valueKey = validPie[0]?.value !== undefined ? "value" : seriesKeys[0] || "value";
    const pieChartNode = (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={validPie}
              dataKey={valueKey}
              nameKey="name"
              cx="50%"
              cy="46%"
              innerRadius={Math.max(36, Math.round(height * 0.21))}
              outerRadius={Math.max(60, Math.round(height * 0.35))}
              paddingAngle={3}
              activeIndex={activePieIndex}
              activeShape={renderActivePieShape}
              onMouseEnter={(_, index) => setActivePieIndex(index)}
              isAnimationActive
              animationDuration={800}
            >
              {validPie.map((entry, idx) => (
                <Cell
                  key={`${entry.name}-${idx}`}
                  fill={entry.color || palette.maturity[idx % palette.maturity.length]}
                />
              ))}
            </Pie>
            <RechartsTooltip contentStyle={tooltipStyle} />
            <Legend verticalAlign="bottom" wrapperStyle={{ fontSize: 11.5, paddingTop: 2 }} />
          </PieChart>
        </ResponsiveContainer>
      </div>
    );

    if (dataset?.fleetSummary && Array.isArray(dataset?.kpiStats) && dataset.kpiStats.length > 0) {
      return (
        <Row gutter={[12, 12]} align="middle">
          <Col xs={24} md={12}>
            {pieChartNode}
          </Col>
          <Col xs={24} md={12}>
            <Row gutter={[8, 8]}>
              {dataset.kpiStats.map((stat) => (
                <Col xs={24} key={stat.label}>
                  <MetricStatCard
                    label={stat.label}
                    value={stat.value}
                    accentColor={stat.color}
                    helper={stat.helper}
                    onClick={stat.href ? () => navigate(stat.href) : undefined}
                  />
                </Col>
              ))}
            </Row>
          </Col>
        </Row>
      );
    }

    return pieChartNode;
  }

  if (rows.length === 0 || seriesKeys.length === 0) {
    return (
      <div style={{ height, display: "flex", alignItems: "center", justifyContent: "center" }}>
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No data for selected filters" />
      </div>
    );
  }

  if (effectiveType === "horizontal-bar") {
    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={rows} layout="vertical" margin={{ top: 12, right: 20, left: 20, bottom: 28 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
            <XAxis type="number" tick={{ fill: palette.axisText, fontSize: 11 }} label={horizontalValueLabel} />
            <YAxis type="category" dataKey={categoryKey} tickFormatter={formatCategoryTick} width={105} tick={{ fill: palette.axisText, fontSize: 11 }} label={horizontalCategoryLabel} />
            <RechartsTooltip contentStyle={tooltipStyle} />
            <Legend
              verticalAlign="top"
              onClick={toggleSeries}
              wrapperStyle={{ cursor: "pointer", fontSize: 11.5, paddingBottom: 2 }}
            />
            {seriesKeys.map((key, idx) => (
              <Bar
                key={key}
                dataKey={key}
                fill={getSeriesColor(key, idx)}
                radius={[0, 4, 4, 0]}
                hide={Boolean(hiddenSeries[key])}
                isAnimationActive
                animationDuration={800 + idx * 80}
              >
                {seriesKeys.length === 1 &&
                  rows.map((entry, rowIdx) => (
                    <Cell
                      key={`hbar-${rowIdx}`}
                      fill={entry.color || getSeriesColor(key, idx)}
                    />
                  ))}
              </Bar>
            ))}
          </BarChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (effectiveType === "line") {
    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <LineChart data={rows} margin={{ top: 12, right: 20, left: 18, bottom: 28 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
            <XAxis dataKey={categoryKey} tickFormatter={formatCategoryTick} tick={{ fill: palette.axisText, fontSize: 11 }} label={categoryAxisLabel} />
            <YAxis tick={{ fill: palette.axisText, fontSize: 11 }} label={valueAxisLabel} />
            <RechartsTooltip contentStyle={tooltipStyle} />
            <Legend
              verticalAlign="top"
              onClick={toggleSeries}
              wrapperStyle={{ cursor: "pointer", fontSize: 11.5, paddingBottom: 2 }}
            />
            {seriesKeys.map((key, idx) => (
              <Line
                key={key}
                type="monotone"
                dataKey={key}
                stroke={getSeriesColor(key, idx)}
                strokeWidth={2.2}
                dot={{ r: 2.5 }}
                activeDot={{ r: 5 }}
                hide={Boolean(hiddenSeries[key])}
                isAnimationActive
                animationDuration={850}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </div>
    );
  }

  if (effectiveType === "area") {
    return (
      <div style={{ width: "100%", height }}>
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={rows} margin={{ top: 12, right: 20, left: 18, bottom: 28 }}>
            <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
            <XAxis dataKey={categoryKey} tickFormatter={formatCategoryTick} tick={{ fill: palette.axisText, fontSize: 11 }} label={categoryAxisLabel} />
            <YAxis tick={{ fill: palette.axisText, fontSize: 11 }} label={valueAxisLabel} />
            <RechartsTooltip contentStyle={tooltipStyle} />
            <Legend
              verticalAlign="top"
              onClick={toggleSeries}
              wrapperStyle={{ cursor: "pointer", fontSize: 11.5, paddingBottom: 2 }}
            />
            {seriesKeys.map((key, idx) => {
              const color = getSeriesColor(key, idx);
              return (
                <Area
                  key={key}
                  type="monotone"
                  dataKey={key}
                  stroke={color}
                  fill={color}
                  fillOpacity={0.2}
                  strokeWidth={2.2}
                  hide={Boolean(hiddenSeries[key])}
                  isAnimationActive
                  animationDuration={850}
                />
              );
            })}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    );
  }

  // Grouped or Stacked vertical Bar Chart
  const stacked = effectiveType === "stacked-bar";
  return (
    <div style={{ width: "100%", height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 12, right: 20, left: 18, bottom: 28 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
          <XAxis dataKey={categoryKey} tickFormatter={formatCategoryTick} tick={{ fill: palette.axisText, fontSize: 12 }} label={categoryAxisLabel} />
          <YAxis tick={{ fill: palette.axisText, fontSize: 12 }} label={valueAxisLabel} />
          <RechartsTooltip contentStyle={tooltipStyle} />
          <Legend
            verticalAlign="top"
            onClick={toggleSeries}
            wrapperStyle={{ cursor: "pointer", fontSize: 12, paddingBottom: 6 }}
          />
          {seriesKeys.map((key, idx) => (
            <Bar
              key={key}
              dataKey={key}
              fill={getSeriesColor(key, idx)}
              stackId={stacked ? "stack" : undefined}
              radius={stacked ? [0, 0, 0, 0] : [4, 4, 0, 0]}
              hide={Boolean(hiddenSeries[key])}
              isAnimationActive
              animationDuration={800 + idx * 80}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
