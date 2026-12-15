import { getBusinessModelName } from "@/utils/businessModelNames";
import React, { useMemo, useState } from "react";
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
import { Empty } from "antd";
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


const currentMonth = "Oct '24";

const rawData = [
  { month: "Jan '24", Employee_sat_v1: 1000, Sales_bot_v1: 1200, Contract_review_v2: 200, Solution_recommender_v1: 300, Case_writing_v1: 150 },
  { month: "Feb '24", Employee_sat_v1: 2200, Sales_bot_v1: 3000, Contract_review_v2: 1000, Solution_recommender_v1: 280, Case_writing_v1: 220 },
  { month: "Mar '24", Employee_sat_v1: 2800, Sales_bot_v1: 3500, Contract_review_v2: 1800, Solution_recommender_v1: 450, Case_writing_v1: 180 },
  { month: "Apr '24", Employee_sat_v1: 3900, Sales_bot_v1: 4500, Contract_review_v2: 1900, Solution_recommender_v1: 620, Case_writing_v1: 350 },
  { month: "May '24", Employee_sat_v1: 4000, Sales_bot_v1: 2500, Contract_review_v2: 1700, Solution_recommender_v1: 580, Case_writing_v1: 480 },
  { month: "Jun '24", Employee_sat_v1: 5700, Sales_bot_v1: 4700, Contract_review_v2: 2000, Solution_recommender_v1: 750, Case_writing_v1: 420 },
  { month: "Jul '24", Employee_sat_v1: 5000, Sales_bot_v1: 4000, Contract_review_v2: 1500, Solution_recommender_v1: 900, Case_writing_v1: 600 },
  { month: "Aug '24", Employee_sat_v1: 4200, Sales_bot_v1: 4300, Contract_review_v2: 1600, Solution_recommender_v1: 820, Case_writing_v1: 680 },
  { month: "Sep '24", Employee_sat_v1: 3900, Sales_bot_v1: 4200, Contract_review_v2: 1800, Solution_recommender_v1: 1100, Case_writing_v1: 750 },
  { month: "Oct '24", Forecast_Employee_sat_v1: 3800, Sales_bot_v1: 4500, Contract_review_v2: 2000, Solution_recommender_v1: 980, Case_writing_v1: 820 },
  { month: "Nov '24", Forecast_Employee_sat_v1: 3800, Sales_bot_v1: 4500, Contract_review_v2: 2200, Forecast_Solution_recommender_v1: 1150, Forecast_Case_writing_v1: 900 },
  { month: "Dec '24", Forecast_Employee_sat_v1: 3600, Sales_bot_v1: 4800, Contract_review_v2: 2300, Forecast_Solution_recommender_v1: 1300, Forecast_Case_writing_v1: 980 },
  { month: "Jan '25", Forecast_Employee_sat_v1: 3400, Sales_bot_v1: 4400, Contract_review_v2: 2100, Forecast_Solution_recommender_v1: 1250, Forecast_Case_writing_v1: 1050 },
  { month: "Feb '25", Forecast_Employee_sat_v1: 3800, Sales_bot_v1: 4900, Contract_review_v2: 2500, Forecast_Solution_recommender_v1: 1400, Forecast_Case_writing_v1: 1100 },
];

const MODEL_COLOR_KEYS = {
  Sales_bot_v1: 0,
  Employee_sat_v1: 1,
  Solution_recommender_v1: 2,
  Case_writing_v1: 3,
  Contract_review_v2: 4,
};

const generateUpperLowerRange = (forecastValue, monthIndex) => {
  const percentage = [0.05, 0.07, 0.09, 0.11, 0.13, 0.15, 0.17, 0.19, 0.21, 0.23, 0.25];
  const currentPct = percentage[Math.min(monthIndex, percentage.length - 1)];
  return {
    lower: Math.round(forecastValue * (1 - currentPct)),
    upper: Math.round(forecastValue * (1 + currentPct)),
  };
};

export function ForecastTrendChart({ selectedModels = [] }) {
  const { isDark } = useKortexTheme();
  const palette = getSemanticChartPalette(isDark);
  const [hiddenSeries, setHiddenSeries] = useState({});
  const [showBands, setShowBands] = useState("bands");

  const textColor = palette.axisText;
  const gridColor = palette.gridLine;

  const getModelColor = (model) => {
    const idx = MODEL_COLOR_KEYS[model] ?? 0;
    return palette.series[idx % palette.series.length];
  };

  const { chartRows, exportRows } = useMemo(() => {
    const forecastStartIndex = rawData.findIndex((item) => item.month === currentMonth);

    const rows = rawData.map((item, index) => {
      const point = { month: item.month };
      selectedModels.forEach((model) => {
        const isForecast = index >= forecastStartIndex;
        const isTransitionMonth = index === forecastStartIndex - 1;
        const forecastMonthIdx = isForecast ? index - forecastStartIndex : 0;
        const value = item[model];
        const forecastValue = item[`Forecast_${model}`];
        const baseForBand = isForecast ? forecastValue ?? value : value;
        const { lower, upper } = generateUpperLowerRange(baseForBand || 0, forecastMonthIdx);

        if (isForecast) {
          point[`${model}_actual`] = null;
          point[`${model}_forecast`] = forecastValue ?? value ?? null;
          point[`${model}_band`] = [lower, upper];
          point[`${model}_lower`] = lower;
          point[`${model}_upper`] = upper;
        } else if (isTransitionMonth) {
          point[`${model}_actual`] = value ?? null;
          point[`${model}_forecast`] = value ?? null;
          point[`${model}_band`] = [value, value];
          point[`${model}_lower`] = value ?? null;
          point[`${model}_upper`] = value ?? null;
        } else {
          point[`${model}_actual`] = value ?? null;
          point[`${model}_forecast`] = null;
          point[`${model}_band`] = null;
          point[`${model}_lower`] = null;
          point[`${model}_upper`] = null;
        }
      });
      return point;
    });

    const flatExport = rows.map((row) => {
      const item = { Month: row.month };
      selectedModels.forEach((model) => {
        item[`${model} (Actual)`] = row[`${model}_actual`] ?? "";
        item[`${model} (Forecast)`] = row[`${model}_forecast`] ?? "";
        item[`${model} (Lower Bound)`] = row[`${model}_lower`] ?? "";
        item[`${model} (Upper Bound)`] = row[`${model}_upper`] ?? "";
      });
      return item;
    });

    return { chartRows: rows, exportRows: flatExport };
  }, [selectedModels]);

  const toggleSeries = (entry) => {
    const key = entry?.dataKey;
    if (!key) return;
    setHiddenSeries((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  return (
    <AnimatedChartCard
      title="Trend Analysis"
      subtitle="Historical spend and forecast with confidence ranges for selected FinOps models. Click legend items to toggle series."
      exportName="kortex-finops-forecast"
      exportData={exportRows}
      mode={showBands}
      onModeChange={setShowBands}
      modeOptions={[
        { label: "With Confidence Bands", value: "bands" },
        { label: "Lines Only", value: "lines" },
      ]}
    >
      {({ isExpanded }) =>
        selectedModels.length === 0 ? (
          <Empty description="Select at least one model to display forecast trends." />
        ) : (
          <div style={{ width: "100%", height: isExpanded ? 480 : 360 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={chartRows} margin={{ top: 12, right: 24, left: 28, bottom: 30 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="month" tickFormatter={formatKortexMonthYear} tick={{ fill: textColor, fontSize: 12 }} label={{ value: "Month", position: "insideBottom", offset: -8, fill: textColor, fontSize: 11 }} />
                <YAxis tick={{ fill: textColor, fontSize: 12 }} label={{ value: "Forecast value", angle: -90, position: "insideLeft", fill: textColor, fontSize: 11 }} />
                <ReferenceLine
                  x={currentMonth}
                  stroke={isDark ? "#94A3B8" : "#475569"}
                  strokeDasharray="4 4"
                  label={{ value: `Current (${currentMonth})`, fill: textColor, fontSize: 11, position: "top" }}
                />
                <RechartsTooltip
                  content={({ active, payload, label }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload;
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
                        <div style={{ fontWeight: 700, marginBottom: 6 }}>{label}</div>
                        {selectedModels.map((model) => {
                          const color = getModelColor(model);
                          const actual = row[`${model}_actual`];
                          const forecast = row[`${model}_forecast`];
                          const lower = row[`${model}_lower`];
                          const upper = row[`${model}_upper`];
                          return (
                            <div key={model} style={{ marginBottom: 4 }}>
                              <span style={{ color, fontWeight: 600 }}>{getBusinessModelName(model)}: </span>
                              {actual != null && (
                                <span>Actual ${new Intl.NumberFormat("en-US").format(actual)} </span>
                              )}
                              {forecast != null && (
                                <span>
                                  Forecast ${new Intl.NumberFormat("en-US").format(forecast)}
                                  {lower != null && upper != null && (
                                    <span style={{ opacity: 0.78 }}>
                                      {" "}
                                      (Range: ${new Intl.NumberFormat("en-US").format(lower)} - $
                                      {new Intl.NumberFormat("en-US").format(upper)})
                                    </span>
                                  )}
                                </span>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    );
                  }}
                />
                <Legend
                  verticalAlign="top"
                  onClick={toggleSeries}
                  wrapperStyle={{ cursor: "pointer", fontSize: 12, paddingBottom: 8 }}
                />
                {selectedModels.map((model) => {
                  const color = getModelColor(model);
                  return (
                    <React.Fragment key={model}>
                      {showBands === "bands" && (
                        <Area
                          type="monotone"
                          dataKey={`${model}_band`}
                          stroke="none"
                          fill={color}
                          fillOpacity={0.14}
                          legendType="none"
                          tooltipType="none"
                          isAnimationActive
                          animationDuration={800}
                        />
                      )}
                      <Line
                        type="monotone"
                        dataKey={`${model}_actual`}
                        name={`${getBusinessModelName(model)} (Actual)`}
                        stroke={color}
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        activeDot={{ r: 6 }}
                        hide={Boolean(hiddenSeries[`${model}_actual`])}
                        isAnimationActive
                        animationDuration={850}
                      />
                      <Line
                        type="monotone"
                        dataKey={`${model}_forecast`}
                        name={`${getBusinessModelName(model)} (Forecast)`}
                        stroke={color}
                        strokeDasharray="6 4"
                        strokeWidth={2.5}
                        dot={{ r: 3 }}
                        activeDot={{ r: 6 }}
                        hide={Boolean(hiddenSeries[`${model}_forecast`])}
                        isAnimationActive
                        animationDuration={950}
                      />
                    </React.Fragment>
                  );
                })}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        )
      }
    </AnimatedChartCard>
  );
}
