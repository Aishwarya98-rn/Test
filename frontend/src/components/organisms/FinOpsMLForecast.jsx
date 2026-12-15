import { getBusinessModelName } from "@/utils/businessModelNames";
import React, { useEffect, useMemo, useState } from "react";
import axios from "axios";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip as RechartsTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Alert, Card, Col, Empty, Row, Space, Typography } from "antd";
import { API_ENDPOINTS } from "@/api/endpoints";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { AnimatedChartCard } from "@/components/organisms/AnimatedChartCard";
import { useKortexTheme } from "@/theme/ThemeContext";
import { getSemanticChartPalette } from "@/theme/chartPalette";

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

const RATE = 2.2;

// Standardized indicative visualization.
// These percentages are presentation assumptions,
// not statistically calibrated prediction intervals.
const FORECAST_RANGE_RATIOS = [0.08, 0.12, 0.17, 0.23];

const indicativeBounds = (value, index) => {
  if (value == null) return null;
  const ratio = FORECAST_RANGE_RATIOS[index];
  return {
    lower: Math.max(0, value * (1 - ratio)),
    upper: value * (1 + ratio),
  };
};

const COLORS = ["#00338D", "#E85D04", "#008F7A"];

const HISTORICAL_MONTHS = [
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
];

const FORECAST_MONTHS = ["2026-12", "2027-01", "2027-02", "2027-03"];

const MONTHS = [...HISTORICAL_MONTHS, ...FORECAST_MONTHS];

const money = (usd) =>
  usd == null || !Number.isFinite(Number(usd))
    ? "N/A"
    : new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: "INR",
        maximumFractionDigits: 2,
      }).format(Number(usd) * RATE);

const labelMonth = (month) => {
  const [year, m] = month.split("-").map(Number);
  return new Date(Date.UTC(year, m - 1, 1)).toLocaleDateString("en-US", {
    month: "short",
    year: "2-digit",
    timeZone: "UTC",
  });
};

const API_BASE = API_ENDPOINTS.CALCULATE_DRIFT.replace(/\/calc_drift$/, "");

const post = (path, body, signal) => {
  const token = window.localStorage.getItem("token");
  if (!token) throw new Error("Please sign in again.");

  return axios.post(`${API_BASE}${path}`, body, {
    headers: { Authorization: `Bearer ${token}` },
    signal,
    timeout: 15000,
  });
};

export function FinOpsMLForecast({ selectedModels = [] }) {
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [hiddenSeries, setHiddenSeries] = useState({});

  const selectionKey = JSON.stringify(selectedModels);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      if (!selectedModels.length) {
        setResults([]);
        return;
      }

      setLoading(true);
      setError("");
      setResults([]);

      try {
        const fetched = await Promise.all(
          selectedModels.map(async (name) => {
            const res = await post(
              "/finops/forecast",
              {
                model_name: name,
                algorithm: "auto",
              },
              controller.signal
            );
            return res.data;
          })
        );

        if (active) setResults(fetched);
      } catch (err) {
        if (active && err.code !== "ERR_CANCELED") {
          setError(
            err.response?.data?.error ||
              err.message ||
              "Unable to load forecasts."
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
  }, [selectionKey]);

  const { chartRows, exportRows } = useMemo(() => {
    const rows = MONTHS.map((month) => ({
      monthKey: month,
      month: labelMonth(month),
    }));

    const exports = MONTHS.map((month) => ({
      Month: labelMonth(month),
    }));

    results.forEach((result) => {
      const name = result.model_name;
      const historical = Object.fromEntries(
        (result.historical || []).map((x) => [x.month, x.actual_cost])
      );
      const forecast = Object.fromEntries(
        (result.forecast || []).map((x) => [x.month, x])
      );
      const lastActual = historical["2026-11"] ?? null;

      MONTHS.forEach((month, monthIdx) => {
        const isHistorical = monthIdx < HISTORICAL_MONTHS.length;
        const isTransition = month === "2026-11";
        const forecastIdx = monthIdx - HISTORICAL_MONTHS.length;

        const actualVal = isHistorical ? historical[month] ?? null : null;
        const predictedVal =
          forecastIdx >= 0 ? forecast[month]?.predicted_cost ?? null : null;
        const bounds =
          forecastIdx >= 0 ? indicativeBounds(predictedVal, forecastIdx) : null;

        rows[monthIdx][`${name}_historical`] = actualVal;
        rows[monthIdx][`${name}_forecast`] = isTransition
          ? lastActual
          : predictedVal;
        rows[monthIdx][`${name}_band`] = isTransition && lastActual != null
          ? [lastActual, lastActual]
          : bounds
          ? [bounds.lower, bounds.upper]
          : null;

        exports[monthIdx][`${getBusinessModelName(name)} Historical (INR)`] =
          actualVal != null ? Number((actualVal * RATE).toFixed(2)) : "";
        exports[monthIdx][`${getBusinessModelName(name)} Forecast (INR)`] =
          predictedVal != null ? Number((predictedVal * RATE).toFixed(2)) : "";
      });
    });
return { chartRows: rows, exportRows: exports };
  }, [results]);

  return (
    <AnimatedChartCard
      title="FinOps Cost Forecast Comparison"
      subtitle="Historical expenditure and four-month forecasts (INR)"
      exportData={exportRows}
      exportName="finops-cost-forecast"
    >
      {loading ? (
        <LoadingSpinner tip="Loading model forecasts..." minHeight={260} />
      ) : error ? (
        <Alert type="error" showIcon message={error} />
      ) : results.length === 0 ? (
        <Empty description="Select models and click Analyse Trend to generate ML cost forecasts." />
      ) : (
        <Space direction="vertical" size="middle" style={{ width: "100%" }}>
          <div style={{ width: "100%", height: 420 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={chartRows}
                margin={{ top: 16, right: 20, left: 28, bottom: 30 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke={palette.gridLine} />
                <XAxis dataKey="month" tickFormatter={formatKortexMonthYear} stroke={palette.axisText} fontSize={12} label={{ value: "Month", position: "insideBottom", offset: -8, fill: palette.axisText, fontSize: 11 }} />
                <YAxis
                  stroke={palette.axisText}
                  fontSize={12}
                  width={92}
                  tickFormatter={(value) => money(value)}
                  label={{
                    value: "Cost",
                    angle: -90,
                    position: "insideLeft",
                    fill: palette.axisText,
                    fontSize: 11,
                  }}
                />
                <ReferenceLine
                  x={labelMonth("2026-11")}
                  stroke={palette.textMuted}
                  strokeDasharray="4 4"
                  label={{
                    value: "Forecast Start",
                    fill: palette.textMuted,
                    fontSize: 11,
                    position: "top",
                  }}
                />
                <RechartsTooltip
                  formatter={(value, name, item) => {
                    if (Array.isArray(value)) return [null, null];
                    if (
                      item?.payload?.monthKey === "2026-11" &&
                      String(name).includes(" - Forecast")
                    ) {
                      return [null, null];
                    }
                    return [money(value), name];
                  }}
                  contentStyle={{
                    backgroundColor: palette.tooltipBg,
                    border: `1px solid ${palette.tooltipBorder}`,
                    borderRadius: 10,
                    color: palette.tooltipText,
                  }}
                />
                <Legend
                  onClick={(e) => {
                    if (e?.dataKey) {
                      setHiddenSeries((prev) => ({
                        ...prev,
                        [e.dataKey]: !prev[e.dataKey],
                      }));
                    }
                  }}
                  wrapperStyle={{ cursor: "pointer", paddingTop: 10 }}
                />

                {results.flatMap((result, index) => {
                  const color = COLORS[index % COLORS.length];
                  const name = result.model_name;

                  return [
                    <Area
                      key={`${name}-band`}
                      type="monotone"
                      dataKey={`${name}_band`}
                      name={`${getBusinessModelName(name)} Range`}
                      fill={color}
                      fillOpacity={0.1}
                      stroke="none"
                      legendType="none"
                      tooltipType="none"
                      isAnimationActive
                    />,
                    <Line
                      key={`${name}-historical`}
                      type="monotone"
                      dataKey={`${name}_historical`}
                      name={`${getBusinessModelName(name)} - Historical`}
                      stroke={color}
                      strokeWidth={2.5}
                      dot={{ r: 3 }}
                      connectNulls={false}
                      hide={Boolean(hiddenSeries[`${name}_historical`])}
                      isAnimationActive
                    />,
                    <Line
                      key={`${name}-forecast`}
                      type="monotone"
                      dataKey={`${name}_forecast`}
                      name={`${getBusinessModelName(name)} - Forecast (${result.algorithm})`}
                      stroke={color}
                      strokeWidth={2.5}
                      strokeDasharray="6 5"
                      dot={{ r: 3 }}
                      connectNulls={false}
                      hide={Boolean(hiddenSeries[`${name}_forecast`])}
                      isAnimationActive
                    />
                  ];
                })}
              </ComposedChart>
            </ResponsiveContainer>
          </div>

          <Row gutter={[12, 12]}>
            {results.map((result, index) => (
              <Col xs={24} sm={12} md={8} key={result.model_name}>
                <Card size="small">
                  <Space direction="vertical" size={2}>
                    <Space>
                      <span
                        style={{
                          display: "inline-block",
                          width: 10,
                          height: 10,
                          borderRadius: "50%",
                          backgroundColor: COLORS[index % COLORS.length],
                        }}
                      />
                      <Text strong>{getBusinessModelName(result.model_name)}</Text>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Selected ML algorithm: {result.algorithm}
                    </Text>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </Space>
      )}
    </AnimatedChartCard>
  );
}
