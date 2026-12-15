import React, { useCallback, useEffect, useMemo, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import { useRouter } from "next/router";
import { API_ENDPOINTS } from "@/api/endpoints";
import {
  Area,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Card, Col, Empty, Row, Table, Tabs, message } from "antd";
import {
  dashboard,
  feedback,
  getModelSummary,
  utilizationTable,
} from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { createDefaultDashboard } from "@/utils/widgetRegistry";
import { getBusinessModelName } from "@/utils/businessModelNames";
import { DashboardToolbar } from "@/components/organisms/DashboardToolbar";
import { DashboardWidgetCard } from "@/components/organisms/DashboardWidgetCard";
import { WidgetBuilderModal } from "@/components/organisms/WidgetBuilderModal";

// Preserved verbatim from llmopsv5/pages/dashboard.js
const tableFields = [
  { func: "HR", own: "Sai", price: 1.33 },
  { func: "HR", own: "Raghav", price: 1.9 },
  { func: "MARKETING", own: "Karthik", price: 1.47 },
  { func: "SALES", own: "Ankit", price: 2.44 },
  { func: "FINANCE", own: "Sai", price: 1.99 },
];

const STORAGE_KEY = "kortex_custom_dashboards_v2";
const AI_SECURITY_MIGRATION_KEY = "kortex_dash_ai_security_v3";


// KORTEX_OVERVIEW_FINOPS_V1
const FINOPS_MONTHS = [
  "2026-04", "2026-05", "2026-06", "2026-07",
  "2026-08", "2026-09", "2026-10", "2026-11",
];

// KORTEX_FORECAST_V7
const FINOPS_RATE = 2.2;

const FINOPS_FORECAST_MONTHS = [
  "2026-12",
  "2027-01",
  "2027-02",
  "2027-03",
];

const FINOPS_CHART_MONTHS = [
  ...FINOPS_MONTHS,
  ...FINOPS_FORECAST_MONTHS,
];

// KORTEX_DASHBOARD_FUNNEL_V1
// Presentation assumptions, not calibrated confidence intervals.
const DASHBOARD_FORECAST_RANGE_RATIOS = [
  0.08, 0.12, 0.17, 0.23,
];

const finopsMonthLabel = (month) => {
  const [year, number] = month.split("-");
  const names = [
    "Jan", "Feb", "Mar", "Apr", "May", "Jun",
    "Jul", "Aug", "Sep", "Oct", "Nov", "Dec",
  ];
  return `${names[Number(number) - 1]}'${year.slice(-2)}`;
};

const finopsCurrency = (value) =>
  new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(value);

function OverviewFinopsChart({ models, loading, error }) {
  const router = useRouter();

  const rows = FINOPS_CHART_MONTHS.map((month) => {
    const row = { month: finopsMonthLabel(month) };

    models.forEach((model) => {
      const name = model.model_name;

      // Original historical data key.
      row[name] = FINOPS_MONTHS.includes(month)
        ? model.history?.[month] ?? null
        : null;

      // Separate forecast series.
      row[`${name}_forecast`] =
        month === "2026-11"
          ? model.history?.["2026-11"] ?? null
          : FINOPS_FORECAST_MONTHS.includes(month)
          ? model.forecast?.[month] ?? null
          : null;

      // Indicative forecast funnel, in the same INR units.
      const forecastIndex =
        FINOPS_FORECAST_MONTHS.indexOf(month);

      const predicted =
        forecastIndex >= 0
          ? model.forecast?.[month] ?? null
          : null;

      if (month === "2026-11") {
        const actual = model.history?.["2026-11"] ?? null;
        row[`${name}_band`] =
          actual == null ? null : [actual, actual];
      } else if (
        forecastIndex >= 0 &&
        predicted != null &&
        Number.isFinite(predicted)
      ) {
        const ratio =
          DASHBOARD_FORECAST_RANGE_RATIOS[forecastIndex];

        row[`${name}_band`] = [
          Math.max(0, predicted * (1 - ratio)),
          predicted * (1 + ratio),
        ];
      } else {
        row[`${name}_band`] = null;
      }
    });

    return row;
  });

  return (
    <Card
      size="small"
      title="Frequently Used Models: Cost Trends"
      style={{
        height: "100%",
        cursor: "pointer",
      }}
      hoverable
      onClick={() => router.push("/finops")}
    >
      {loading ? (
        <LoadingSpinner tip="Loading FinOps expenditure..." />
      ) : error ? (
        <Empty description={error} />
      ) : models.length !== 2 ? (
        <Empty description="Two models with FinOps history are required." />
      ) : (
        <>
          <div style={{ fontSize: 12, marginBottom: 8, opacity: 0.75 }}>
            Monthly expenditure and four-month forecast (INR), Apr 2026-Mar 2027
            <div style={{ fontSize: 11, opacity: 0.7, marginTop: 4 }}>
              Shaded areas show indicative forecast ranges, not
              statistically calibrated confidence intervals.
            </div>
          </div>


          <div style={{ width: "100%", height: 380 }}>
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart
                data={rows}
                margin={{ top: 12, right: 20, left: 28, bottom: 38 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  opacity={0.35}
                />

                <XAxis
                  dataKey="month"
                  type="category"
                  interval={0}
                  minTickGap={0}
                  tick={{ fontSize: 10 }}
                  label={{
                    value: "Time Period",
                    position: "insideBottom",
                    offset: -12,
                    fontSize: 12,
                  }}
                />

                <YAxis
                  width={80}
                  tick={{ fontSize: 10 }}
                  label={{
                    value: "Cost (₹)",
                    angle: -90,
                    position: "insideLeft",
                    offset: -5,
                    fontSize: 12,
                  }}
                  tickFormatter={(value) =>
                    Number(value).toLocaleString("en-IN", {
                      notation: "compact",
                      maximumFractionDigits: 1,
                    })
                  }
                />

                <ChartTooltip
                  formatter={(value, name) => [
                    value == null ? "N/A" : finopsCurrency(value),
                    name,
                  ]}
                />

                <Legend wrapperStyle={{ fontSize: 11 }} />

                {models.flatMap((model, index) => {
                  const color =
                    index === 0 ? "#00338D" : "#00A3A1";

                  const displayName =
                    getBusinessModelName(model.model_name);

                  return [
                    <Area
                      key={`${model.model_name}-band`}
                      type="monotone"
                      dataKey={`${model.model_name}_band`}
                      name={`${displayName} - Indicative Range`}
                      fill={color}
                      fillOpacity={0.10}
                      stroke="none"
                      legendType="none"
                      tooltipType="none"
                      isAnimationActive={false}
                    />,
                    <Line
                      key={`${model.model_name}-historical`}
                      type="monotone"
                      dataKey={model.model_name}
                      name={`${displayName} - Historical`}
                      stroke={color}
                      strokeWidth={2.5}
                      dot={{ r: 2 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />,
                    <Line
                      key={`${model.model_name}-forecast`}
                      type="monotone"
                      dataKey={`${model.model_name}_forecast`}
                      name={`${displayName} - Forecast`}
                      stroke={color}
                      strokeWidth={2.5}
                      strokeDasharray="6 5"
                      dot={{ r: 3 }}
                      activeDot={{ r: 5 }}
                      connectNulls={false}
                      isAnimationActive={false}
                    />
                  ];
                })}
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </>
      )}
    </Card>
  );
}

export function DashboardPage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(0, user_id);
  const [tab, setTab] = useState("1");

  // Live API states
  const [frequentlyUsedModels, setFrequentlyUsedModels] = useState([]);
  // KORTEX_UTILIZATION_CLEANUP_V3
  const [finopsDatabaseRows, setFinopsDatabaseRows] = useState([]);
  const [overviewFinopsModels, setOverviewFinopsModels] = useState([]);
  const [overviewFinopsLoading, setOverviewFinopsLoading] = useState(true);
  const [overviewFinopsError, setOverviewFinopsError] = useState("");

  const [rarelyUsedModels, setRarelyUsedModels] = useState([]);
  const [recentlyDeployedModels, setRecentlyDeployedModels] = useState([]);
  const [modelMaturity, setModelMaturity] = useState({});
  const [repository, setRepository] = useState([]);
  const [driftData, setDriftData] = useState([]);
  const [modelSummary, setModelSummary] = useState([]);
  const [aiSecurityFleet, setAiSecurityFleet] = useState(null);
  const [aiSecurityLoading, setAiSecurityLoading] = useState(false);
  const [aiSecurityError, setAiSecurityError] = useState("");
  const [downloadingFlaggedReport, setDownloadingFlaggedReport] = useState(false);

  // Widget Builder Workspace states
  const [dashboards, setDashboards] = useState(() => [createDefaultDashboard()]);
  const [activeDashboardId, setActiveDashboardId] = useState("exec-overview");
  const [editMode, setEditMode] = useState(false);
  const [showLibrary, setShowLibrary] = useState(false);
  const [builderOpen, setBuilderOpen] = useState(false);
  const [editingWidget, setEditingWidget] = useState(null);
  const [presetChartType, setPresetChartType] = useState(null);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed?.dashboards) && parsed.dashboards.length > 0) {
          let loadedDashboards = parsed.dashboards;
          if (!localStorage.getItem(AI_SECURITY_MIGRATION_KEY)) {
            const defaultAiWidget = (createDefaultDashboard().widgets || []).find(
              (w) => w.id === "w-ai-security"
            );
            loadedDashboards = loadedDashboards.map((d) => {
              const cleaned = (d.widgets || [])
                .filter(
                  (w) =>
                    w.id !== "w-at-risk-rag" &&
                    !["rag_at_risk_pipelines", "rag_control_scores"].includes(w.sourceId)
                )
                .map((w) =>
                  w.id === "w-ai-security"
                    ? {
                        ...w,
                        title: "AI Security",
                        span: 12,
                        config: {
                          ...(w.config || {}),
                          selectedParams: ["Score", "Queries", "Flagged", "Blocked"],
                        },
                      }
                    : w
                );
              if (
                d.id === "exec-overview" &&
                defaultAiWidget &&
                !cleaned.some((w) => w.id === "w-ai-security" || w.sourceId === "ai_security")
              ) {
                return { ...d, widgets: [...cleaned, defaultAiWidget] };
              }
              return { ...d, widgets: cleaned };
            });
            localStorage.setItem(AI_SECURITY_MIGRATION_KEY, "1");
            localStorage.setItem(
              STORAGE_KEY,
              JSON.stringify({
                dashboards: loadedDashboards,
                activeId: parsed.activeId || loadedDashboards[0].id,
              })
            );
          }
          setDashboards(loadedDashboards);
          setActiveDashboardId(parsed.activeId || loadedDashboards[0].id);
        }
      }
    } catch {
      // keep default
    }
  }, []);

  const persistDashboards = (nextDashboards, nextActiveId) => {
    setDashboards(nextDashboards);
    if (nextActiveId) setActiveDashboardId(nextActiveId);
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          dashboards: nextDashboards,
          activeId: nextActiveId || activeDashboardId,
        })
      );
    } catch {
      // ignore storage quota errors
    }
  };

  useEffect(() => {
    if (!user_id) return;

    const userId = localStorage.getItem("userid")
      ? parseInt(localStorage.getItem("userid"), 10)
      : user_id;

    dashboard(userId)
      .then((res) => {
        setModelMaturity(res.data?.model_maturity || {});
        const arr = Object.entries(res.data?.platform_repository || {}).map(
          ([key, value]) => ({
            name: key,
            data: value,
          })
        );
        setRepository(arr);
        const arr1 = Object.entries(res.data?.dashboard_top_model || {}).map(
          ([key, value]) => ({
            name: key,
            data: value,
          })
        );
        setDriftData(arr1);
      })
      .catch((e) => {
        message.error(
          e.message?.includes("403")
            ? "No enough permissions for user!"
            : e.message
        );
      });

    getModelSummary()
      .then((res) => {
        setModelSummary(Array.isArray(res.data) ? res.data : []);
      })
      .catch(() => {});

    utilizationTable()
      .then((response) => {
        const data = response.data || {};
        setFrequentlyUsedModels(
          (data.frequently_used_models || []).map((model, idx) => ({
            model_name: model.model_name,
            usage: `${model.usage.toFixed(2)}%`,
            inference_cost: "N/A",
            price: tableFields[idx]?.price,
            func: tableFields[idx]?.func,
            own: tableFields[idx]?.own,
          }))
        );
        setRarelyUsedModels(
          (data.rarely_used_models || []).map((model, idx) => ({
            model_name: model.model_name,
            usage: `${model.usage.toFixed(2)}%`,
            inference_cost: "N/A",
            price: tableFields[idx + 2]?.price,
            func: tableFields[idx + 2]?.func,
            own: tableFields[idx + 2]?.own,
          }))
        );
      })
      .catch((error) => {
        message.error(
          error.message?.includes("403")
            ? "No enough permissions for user!"
            : error.message
        );
      });

    feedback()
      .then((response) => {
        const data = response.data || {};
        const processedData = Object.entries(data).map(
          ([modelName, modelData]) => ({
            model_name: modelName,
            feedback: modelData.average,
            function: modelData.function,
            model_created_by: modelData.model_created_by,
            model_created_on: modelData.model_created_on,
          })
        );
        const sortedData = processedData
          .sort(
            (a, b) =>
              new Date(b.model_created_on) - new Date(a.model_created_on)
          )
          .slice(0, 7);
        setRecentlyDeployedModels(sortedData);
      })
      .catch((error) => {
        message.error(
          error.message?.includes("403")
            ? "No enough permissions for user!"
            : error.message
        );
      });
  }, [user_id]);


  // Load FinOps history for the Overview chart.
  useEffect(() => {
    if (!user_id) return;

    const controller = new AbortController();
    let active = true;

    const postFinops = (path, body) => {
      const token = window.localStorage.getItem("token");
      if (!token) throw new Error("Please sign in again.");

      const base = API_ENDPOINTS.CALCULATE_DRIFT.replace(
        /\/calc_drift$/,
        ""
      );

      return axios.post(`${base}${path}`, body, {
        headers: { Authorization: `Bearer ${token}` },
        signal: controller.signal,
        timeout: 15000,
      });
    };

    async function load() {
      setOverviewFinopsLoading(true);
      setOverviewFinopsError("");

      try {
        const response = await postFinops(
          "/finops/forecast/models",
          {}
        );

        const available = response.data?.models || [];

        if (!Array.isArray(available)) {
          throw new Error("Invalid FinOps model response");
        }

        const results = [];

        for (let i = 0; i < available.length; i += 4) {
          if (controller.signal.aborted) return;

          const batch = await Promise.allSettled(
            available.slice(i, i + 4).map((model) =>
              postFinops("/finops/forecast", {
                model_name: model.model_name,
                algorithm: "auto",
              })
            )
          );

          batch.forEach((item) => {
            if (item.status === "fulfilled") {
              results.push(item.value.data);
            }
          });
        }

        const mapped = results
          .filter((item) => typeof item?.model_name === "string")
          .map((item) => {
            const history = {};
            const forecast = {};

            (item.historical || []).forEach((point) => {
              if (
                FINOPS_MONTHS.includes(point.month) &&
                point.actual_cost != null &&
                Number.isFinite(Number(point.actual_cost)) &&
                Number(point.actual_cost) >= 0
              ) {
                history[point.month] =
                  Number(point.actual_cost) * FINOPS_RATE;
              }
            });

            (item.forecast || []).forEach((point) => {
              if (
                FINOPS_FORECAST_MONTHS.includes(point.month) &&
                point.predicted_cost != null &&
                Number.isFinite(Number(point.predicted_cost)) &&
                Number(point.predicted_cost) >= 0
              ) {
                forecast[point.month] =
                  Number(point.predicted_cost) * FINOPS_RATE;
              }
            });

            return {
              model_name: item.model_name,
              history,
              forecast,
              availableMonths: Object.keys(history).length,
            };
          })
          .filter((item) => item.availableMonths > 0);

        if (active) setOverviewFinopsModels(mapped);
      } catch (error) {
        if (active && !controller.signal.aborted) {
          setOverviewFinopsError(
            error.response?.data?.error ||
            error.message ||
            "FinOps expenditure unavailable"
          );
        }
      } finally {
        if (active) setOverviewFinopsLoading(false);
      }
    }

    load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [user_id]);

  // Fetch model business function and cost/query
  // directly from the FinOps database API.
  useEffect(() => {
    if (!user_id) return;

    const controller = new AbortController();

    async function loadFinopsDatabase() {
      try {
        const base = API_ENDPOINTS.CALCULATE_DRIFT.replace(
          /\/calc_drift$/,
          ""
        );

        const token = window.localStorage.getItem("token");

        if (!token) {
          throw new Error("Please sign in again.");
        }

        const response = await axios.get(
          `${base}/finops_data`,
          {
            headers: {
              Authorization: `Bearer ${token}`,
            },
            signal: controller.signal,
            timeout: 15000,
          }
        );

        if (!Array.isArray(response.data)) {
          throw new Error("Invalid FinOps database response");
        }

        setFinopsDatabaseRows(response.data);

      } catch (error) {
        if (!controller.signal.aborted) {
          console.warn(
            "FinOps database metadata unavailable:",
            error.message
          );
          setFinopsDatabaseRows([]);
        }
      }
    }

    loadFinopsDatabase();

    return () => controller.abort();
  }, [user_id]);

  const overviewSelectedModels = useMemo(() => {
    const available = new Map(
      overviewFinopsModels.map((model) => [
        model.model_name,
        model,
      ])
    );

    const selected = [];
    const used = new Set();

    const add = (name, usageModel = null) => {
      if (
        !available.has(name) ||
        used.has(name) ||
        selected.length >= 2
      ) return;

      selected.push({
        ...available.get(name),
        usage: usageModel?.usage ?? "N/A",
        fallback: !usageModel,
      });

      used.add(name);
    };

    // Prioritize actual frequently used models.
    frequentlyUsedModels.forEach((model) => {
      add(model.model_name, model);
    });

    // Fallback based on available history, not invented usage.
    [...overviewFinopsModels]
      .sort((a, b) =>
        b.availableMonths - a.availableMonths ||
        a.model_name.localeCompare(b.model_name)
      )
      .forEach((model) => add(model.model_name));

    return selected.slice(0, 2);
  }, [frequentlyUsedModels, overviewFinopsModels]);

  const loadAiSecurityFleet = useCallback(async () => {
    const token =
      typeof window !== "undefined" ? window.localStorage.getItem("token") : null;
    if (!token) {
      setAiSecurityError("Session token is missing. Please sign in again.");
      return;
    }

    setAiSecurityLoading(true);
    setAiSecurityError("");
    try {
      const response = await axios.post(
        API_ENDPOINTS.RAG_SECURITY_FLEET,
        { scope: "auto", time_range: "all" },
        { headers: { Authorization: `Bearer ${token}` }, timeout: 45000 }
      );
      setAiSecurityFleet(response.data);
      return;
    } catch (fleetError) {
      // Fallback for deployments where /rag-security/analyze-fleet is not yet restarted:
      // fetch pipelines from /ragstore and scan via /api/rag-security/analyze in batches.
      try {
        const storedUserId = window.localStorage.getItem("userid");
        const parsedUserId = storedUserId ? parseInt(storedUserId, 10) : user_id;
        const storeResponse = await axios.post(
          API_ENDPOINTS.RAG_STORE,
          { userid: parsedUserId, user_id: parsedUserId, format: "detailed" },
          { headers: { Authorization: `Bearer ${token}` }, timeout: 15000 }
        );
        const rawList = Array.isArray(storeResponse.data) ? storeResponse.data : [];
        const entries = rawList
          .map((item) =>
            typeof item === "string"
              ? { pipeline_name: item.trim(), owner_user_id: parsedUserId }
              : {
                  pipeline_name: String(item?.pipeline_name || "").trim(),
                  owner_user_id: Number(item?.owner_user_id ?? parsedUserId),
                }
          )
          .filter((item) => item.pipeline_name);

        let effectiveScope =
          entries.some((e) => e.owner_user_id !== parsedUserId) ? "all" : "user";
        const uniqueNames = Array.from(new Set(entries.map((e) => e.pipeline_name)));
        const analysisByName = new Map();

        const analyzeOne = async (pipelineName) => {
          try {
            const res = await axios.post(
              API_ENDPOINTS.RAG_SECURITY_ANALYZE,
              { pipeline: pipelineName, scope: effectiveScope, time_range: "all" },
              { headers: { Authorization: `Bearer ${token}` }, timeout: 30000 }
            );
            return res.data;
          } catch (err) {
            if (err?.response?.status === 403 && effectiveScope === "all") {
              effectiveScope = "user";
              const retryRes = await axios.post(
                API_ENDPOINTS.RAG_SECURITY_ANALYZE,
                { pipeline: pipelineName, scope: "user", time_range: "all" },
                { headers: { Authorization: `Bearer ${token}` }, timeout: 30000 }
              );
              return retryRes.data;
            }
            return null;
          }
        };

        for (let i = 0; i < uniqueNames.length; i += 4) {
          const batch = uniqueNames.slice(i, i + 4);
          const results = await Promise.all(batch.map((name) => analyzeOne(name)));
          batch.forEach((name, idx) => {
            if (results[idx]) analysisByName.set(name, results[idx]);
          });
        }

        if (analysisByName.size === 0 && uniqueNames.length > 0) {
          throw fleetError;
        }

        const riskCounts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
        const pipelines = entries.map((entry) => {
          const a = analysisByName.get(entry.pipeline_name) || {};
          const rawRisk = String(a.risk_level || "LOW").toUpperCase();
          const riskLevel = ["HIGH", "MEDIUM", "LOW"].includes(rawRisk) ? rawRisk : "LOW";
          riskCounts[riskLevel] += 1;
          return {
            key: `${entry.owner_user_id}:${entry.pipeline_name}`,
            pipeline: entry.pipeline_name,
            owner_user_id: entry.owner_user_id,
            score: a.score ?? null,
            risk_level: riskLevel,
            total_queries: a.total_queries ?? 0,
            flagged_queries: a.flagged_queries ?? 0,
            blocked_queries: a.blocked_queries ?? 0,
            unblocked_flagged_queries: a.unblocked_flagged_queries ?? 0,
            control_scores: a.control_scores || {},
          };
        });

        setAiSecurityFleet({
          scope: effectiveScope,
          fleet: {
            total_pipelines: pipelines.length,
            risk_counts: riskCounts,
          },
          pipelines,
        });
      } catch (fallbackError) {
        setAiSecurityError(
          fallbackError?.response?.data?.error ||
            fleetError?.response?.data?.error ||
            fleetError?.message ||
            "Unable to load AI Security pipeline posture."
        );
      }
    } finally {
      setAiSecurityLoading(false);
    }
  }, [user_id]);

  useEffect(() => {
    if (!user_id) return;
    loadAiSecurityFleet();
  }, [user_id, loadAiSecurityFleet]);

  const handleDownloadFlaggedReport = useCallback(async () => {
    const token =
      typeof window !== "undefined" ? window.localStorage.getItem("token") : null;
    if (!token) {
      message.warning("Session token is missing. Please sign in again.");
      return;
    }

    setDownloadingFlaggedReport(true);
    try {
      let summaryRows = [];
      let flaggedQueries = [];

      try {
        const response = await axios.post(
          API_ENDPOINTS.RAG_SECURITY_FLAGGED_REPORT,
          { scope: "auto", time_range: "all" },
          { headers: { Authorization: `Bearer ${token}` }, timeout: 45000 }
        );
        summaryRows = Array.isArray(response.data?.summary_rows)
          ? response.data.summary_rows
          : [];
        flaggedQueries = Array.isArray(response.data?.flagged_queries)
          ? response.data.flagged_queries
          : [];
      } catch {
        // Fallback using existing analyze endpoint across pipelines that have flagged queries
        const fleetPipelines = Array.isArray(aiSecurityFleet?.pipelines)
          ? aiSecurityFleet.pipelines
          : [];
        summaryRows = fleetPipelines.map((p) => ({
          "Pipeline name": p.pipeline,
          Risk: p.risk_level,
          Score: p.score ?? "",
          Queries: p.total_queries ?? 0,
          Flagged: p.flagged_queries ?? 0,
          Blocked: p.blocked_queries ?? 0,
        }));
        const targets = fleetPipelines.filter((p) => (p.flagged_queries || 0) > 0);
        const scope = aiSecurityFleet?.scope === "all" ? "all" : "user";
        for (let i = 0; i < targets.length; i += 4) {
          const batch = targets.slice(i, i + 4);
          const responses = await Promise.all(
            batch.map((p) =>
              axios
                .post(
                  API_ENDPOINTS.RAG_SECURITY_ANALYZE,
                  { pipeline: p.pipeline, scope, time_range: "all" },
                  { headers: { Authorization: `Bearer ${token}` }, timeout: 30000 }
                )
                .catch(() => null)
            )
          );
          batch.forEach((p, idx) => {
            const events = responses[idx]?.data?.events || [];
            events
              .filter((ev) => ev?.status === "FLAGGED" || ev?.status === "BLOCKED")
              .forEach((ev) => {
                flaggedQueries.push({
                  pipeline: p.pipeline,
                  owner_user_id: p.owner_user_id,
                  llmodel: "",
                  model_name: ev.model_used || "",
                  file_path: "",
                  query_user_id: ev.user_id,
                  question: ev.question || "",
                  findings: ev.findings || [],
                  severity: ev.severity || "info",
                  status: ev.status,
                  blocked_by_guardrail: Boolean(ev.blocked_by_guardrail),
                  guardrail_reason: ev.guardrail_reason || "",
                  model_used: ev.model_used || "",
                  timestamp: ev.timestamp || "",
                });
              });
          });
        }
      }

      if (summaryRows.length === 0 && flaggedQueries.length === 0) {
        message.info("No AI Security data available to export.");
        return;
      }

      const flaggedSheetRows = flaggedQueries.map((item) => ({
        "Pipeline name": item.pipeline || "",
        "Pipeline Owner": item.owner_user_id != null ? `User ${item.owner_user_id}` : "",
        "LLM Provider": item.llmodel || "",
        "Pipeline Model": item.model_name || item.model_used || "",
        "Pipeline Files": item.file_path || "",
        "Query User": item.query_user_id != null ? `User ${item.query_user_id}` : "",
        "Flagged Query": item.question || "",
        "Attack Type / Findings": Array.isArray(item.findings) ? item.findings.join(", ") : "",
        Severity: item.severity ? String(item.severity).toUpperCase() : "INFO",
        Status: item.status || "FLAGGED",
        "Blocked by Guardrail": item.blocked_by_guardrail ? "Yes" : "No",
        "Guardrail Reason": item.guardrail_reason || "",
        Timestamp: item.timestamp || "",
      }));

      const workbook = XLSX.utils.book_new();
      const summarySheet = XLSX.utils.json_to_sheet(
        summaryRows.map((row) => ({
          "Pipeline name": row["Pipeline name"],
          Risk: row.Risk,
          Score: row.Score ?? "",
          Queries: row.Queries ?? 0,
          Flagged: row.Flagged ?? 0,
          Blocked: row.Blocked ?? 0,
        }))
      );
      XLSX.utils.book_append_sheet(workbook, summarySheet, "Pipeline Summary");

      const flaggedSheet = XLSX.utils.json_to_sheet(
        flaggedSheetRows.length > 0
          ? flaggedSheetRows
          : [{ Message: "No flagged queries found for the selected scope." }]
      );
      XLSX.utils.book_append_sheet(workbook, flaggedSheet, "Flagged Queries");

      const dateSuffix = new Date().toISOString().slice(0, 10);
      XLSX.writeFile(workbook, `ai-security-flagged-report-${dateSuffix}.xlsx`);
      message.success(
        `Downloaded report (${flaggedSheetRows.length} flagged queries across ${summaryRows.length} pipelines)`
      );
    } catch (error) {
      message.error(
        error?.response?.data?.error ||
          error?.message ||
          "Unable to download flagged queries report."
      );
    } finally {
      setDownloadingFlaggedReport(false);
    }
  }, [aiSecurityFleet]);

  const liveData = useMemo(
    () => ({
      modelSummary,
      repository,
      driftData,
      modelMaturity,
      recentlyDeployedModels,
      frequentlyUsedModels,
      rarelyUsedModels,
      aiSecurityFleet,
      aiSecurityLoading,
      aiSecurityError,
    }),
    [
      modelSummary,
      repository,
      driftData,
      modelMaturity,
      recentlyDeployedModels,
      frequentlyUsedModels,
      rarelyUsedModels,
      aiSecurityFleet,
      aiSecurityLoading,
      aiSecurityError,
    ]
  );

  const activeDashboard = useMemo(
    () => dashboards.find((d) => d.id === activeDashboardId) || dashboards[0],
    [dashboards, activeDashboardId]
  );

  const updateActiveWidgets = (updater) => {
    const next = dashboards.map((d) =>
      d.id === activeDashboard.id
        ? { ...d, widgets: updater(d.widgets || []) }
        : d
    );
    persistDashboards(next);
  };

  const handleCreateDashboard = (name) => {
    const newDash = {
      id: `dash-${Date.now()}`,
      name,
      widgets: [],
    };
    const next = [...dashboards, newDash];
    persistDashboards(next, newDash.id);
    setEditMode(true);
    setShowLibrary(true);
    message.success(`Created dashboard "${name}". Pick widgets to populate it.`);
  };

  const handleDeleteDashboard = (id) => {
    const remaining = dashboards.filter((d) => d.id !== id);
    if (remaining.length === 0) return;
    const nextActive =
      activeDashboardId === id ? remaining[0].id : activeDashboardId;
    persistDashboards(remaining, nextActive);
  };

  const handleResetDefault = () => {
    const freshDefault = createDefaultDashboard();
    const next = dashboards.map((d) =>
      d.id === activeDashboard.id
        ? { ...freshDefault, id: d.id, name: d.id === "exec-overview" ? freshDefault.name : d.name }
        : d
    );
    persistDashboards(next);
    message.success("Reset widgets to default layout");
  };

  const handleSaveWidget = (widgetPayload) => {
    if (editingWidget) {
      updateActiveWidgets((list) =>
        list.map((w) => (w.id === widgetPayload.id ? widgetPayload : w))
      );
      message.success(`Updated "${widgetPayload.title}"`);
    } else {
      updateActiveWidgets((list) => [...list, widgetPayload]);
      message.success(`Added "${widgetPayload.title}" to dashboard`);
    }
    setEditingWidget(null);
    setPresetChartType(null);
  };

  const handleMoveWidget = (idx, direction) => {
    const targetIdx = idx + direction;
    updateActiveWidgets((list) => {
      if (targetIdx < 0 || targetIdx >= list.length) return list;
      const copy = [...list];
      const [moved] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, moved);
      return copy;
    });
  };

  const handleRemoveWidget = (id) => {
    updateActiveWidgets((list) => list.filter((w) => w.id !== id));
    message.info("Widget removed");
  };

  if (permLoading) return <LoadingSpinner />;

  const utilizationColumns = [
    {
      title: "Model Name",
      dataIndex: "model_name",
      key: "model_name",
      render: (name) => getBusinessModelName(name),
    },
    { title: "Usage", dataIndex: "usage", key: "usage" },
    { title: "Avg Inference cost/query (INR)", dataIndex: "price", key: "price" },
    { title: "Function", dataIndex: "func", key: "func" },
    { title: "Model Owner", dataIndex: "own", key: "own" },
  ];

  // Synthetic demo usage values, not observed utilization.
  // Model identities remain synchronized with the Overview graph.
  const DEMO_USAGE_PERCENTAGES = [58, 42];

  const finopsDatabaseMap = new Map(
    finopsDatabaseRows
      .filter((item) => typeof item?.model === "string")
      .map((item) => [item.model, item])
  );

  // KORTEX_MANUAL_FINOPS_V4
  // User-provided metadata; usage percentages remain synthetic.
  const manualFinopsMetadata = {
    "Employee Policy Assistant": {
      func: "HR",
      inference_cost: 2.83,
    },
    "Marketing Campaign Assistant": {
      func: "Operations",
      inference_cost: 1.04,
    },
  };

  const freqRows = overviewSelectedModels.map((model, idx) => {
    const displayName = getBusinessModelName(model.model_name);
    const normalizedName = String(displayName)
      .trim()
      .toLowerCase()
      .replace(/\\s+/g, " ");

    const manual = Object.entries(manualFinopsMetadata)
      .find(([name]) =>
        name.toLowerCase() === normalizedName
      )?.[1];

    return {
      key: `${model.model_name}-${idx}`,
      model_name: model.model_name,
      usage: `${[58, 42][idx].toFixed(2)}%`,
      func: manual?.func ?? "N/A",
      inference_cost: manual?.inference_cost ?? null,
    };
  });

  const frequentModelColumns = [
    {
      title: "Model",
      dataIndex: "model_name",
      key: "model_name",
      render: (name) => getBusinessModelName(name),
    },
    {
      title: "Usage",
      dataIndex: "usage",
      key: "usage",
    },
    {
      title: "Business Function",
      dataIndex: "func",
      key: "func",
    },
    {
      title: "Inference Cost/Query",
      dataIndex: "inference_cost",
      key: "inference_cost",
      render: (value) =>
        value == null
          ? "N/A"
          : new Intl.NumberFormat("en-IN", {
              style: "currency",
              currency: "INR",
              maximumFractionDigits: 2,
            }).format(value),
    },
  ];

  const rareRows = rarelyUsedModels.map((m, idx) => ({
    key: `${m.model_name}-${idx}`,
    ...m,
  }));

  // KORTEX_PAUSED_WIDGET: temporarily hide these sources in every saved layout.
  // Restore by replacing this filtered declaration with the original one.
  const widgets = (activeDashboard?.widgets || []).filter(
    (widget) => !["model_drift", "model_maturity"].includes(widget.sourceId)
  );

  return (
    <div>
      <PageHeroBanner
        title="Executive AI Dashboard"
        subtitle="Build custom telemetry workspaces, slice models by business function, and switch seamlessly between charts and data grids"
        variant="monitoring"
        tabs={[
          { key: "1", label: "Overview", allowed: hasPage("overview") },
          {
            key: "2",
            label: "Model Utilization",
            allowed: hasPage("model utilization"),
          },
        ]}
        activeKey={tab}
        onTabChange={setTab}
      />

      {tab === "1" ? (
        hasPage("overview") ? (
          <div>
            <DashboardToolbar
              dashboards={dashboards}
              activeDashboard={activeDashboard}
              editMode={editMode}
              showLibrary={showLibrary}
              onSelectDashboard={(id) => persistDashboards(dashboards, id)}
              onCreateDashboard={handleCreateDashboard}
              onDeleteDashboard={handleDeleteDashboard}
              onResetDefault={handleResetDefault}
              onToggleEditMode={setEditMode}
              onToggleLibrary={() => setShowLibrary((v) => !v)}
              onOpenBuilder={() => {
                setEditingWidget(null);
                setPresetChartType(null);
                setBuilderOpen(true);
              }}
              onQuickAddType={(wt) => {
                setEditingWidget(null);
                setPresetChartType(wt.type);
                setBuilderOpen(true);
              }}
            />

            {widgets.length === 0 ? (
              <Card>
                <Empty description="This dashboard has no widgets yet. Click '+ Add Widget' or use the Quick Library to build your first widget." />
              </Card>
            ) : (
              <Row gutter={[12, 12]}>
                {widgets.map((widget, idx) => (
                  <React.Fragment key={widget.id}>
                  <Col xs={24} lg={widget.span || 12}>
                    <DashboardWidgetCard
                      widget={widget}
                      liveData={liveData}
                      index={idx}
                      totalCount={widgets.length}
                      editMode={editMode}
                      onMoveLeft={() => handleMoveWidget(idx, -1)}
                      onMoveRight={() => handleMoveWidget(idx, 1)}
                      onConfigure={() => {
                        setEditingWidget(widget);
                        setPresetChartType(null);
                        setBuilderOpen(true);
                      }}
                      onRemove={() => handleRemoveWidget(widget.id)}
                      onRefreshAiSecurity={loadAiSecurityFleet}
                      onDownloadFlaggedReport={handleDownloadFlaggedReport}
                      downloadingFlaggedReport={downloadingFlaggedReport}
                    />
                  </Col>
                  {widget.id === "w-recent-models" && (
                    <Col xs={24} lg={12}>
                      <OverviewFinopsChart
                        models={overviewSelectedModels}
                        loading={overviewFinopsLoading}
                        error={overviewFinopsError}
                      />
                    </Col>
                  )}
                  </React.Fragment>
                ))}
              </Row>
            )}

            <WidgetBuilderModal
              open={builderOpen}
              editingWidget={editingWidget}
              presetChartType={presetChartType}
              liveData={liveData}
              onSave={handleSaveWidget}
              onClose={() => {
                setBuilderOpen(false);
                setEditingWidget(null);
                setPresetChartType(null);
              }}
            />
          </div>
        ) : (
          <NoPermissionsState />
        )
      ) : hasPage("model utilization") ? (
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <Card title="Frequently Used Models">
            <Table
              columns={frequentModelColumns}
              dataSource={freqRows}
              pagination={false}
              scroll={{ x: true, y: 260 }}
            />
          </Card>
          <Card title="Rarely Used Model">
            <Table
              columns={utilizationColumns}
              dataSource={rareRows}
              pagination={false}
              scroll={{ x: true, y: 260 }}
            />
          </Card>
        </div>
      ) : (
        <NoPermissionsState />
      )}
    </div>
  );
}
