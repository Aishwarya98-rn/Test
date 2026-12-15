import { getBusinessModelName } from "@/utils/businessModelNames";
export const VISUALIZATION_TYPES = [
  {
    type: "bar",
    label: "Bar Chart (Grouped)",
    description: "Compare metrics side by side across categories",
    defaultSpan: 12,
  },
  {
    type: "stacked-bar",
    label: "Stacked Bar Chart",
    description: "Compare total composition across categories",
    defaultSpan: 12,
  },
  {
    type: "horizontal-bar",
    label: "Horizontal Bar Chart",
    description: "Rank categories or functions horizontally",
    defaultSpan: 10,
  },
  {
    type: "line",
    label: "Line Chart",
    description: "Track trends or trajectories over time",
    defaultSpan: 14,
  },
  {
    type: "area",
    label: "Area Chart",
    description: "Shaded trend visualization across points",
    defaultSpan: 14,
  },
  {
    type: "pie",
    label: "Donut / Pie Chart",
    description: "Inspect proportional distribution",
    defaultSpan: 10,
  },
  {
    type: "kpi",
    label: "KPI Summary",
    description: "Aggregated metric cards with totals",
    defaultSpan: 8,
  },
  {
    type: "table",
    label: "Data Table",
    description: "Sortable structured grid with export",
    defaultSpan: 10,
  },
  {
    type: "cards",
    label: "Status Cards",
    description: "Compact cards with ratings and owners",
    defaultSpan: 9,
  },
];

export const WIDGET_DATA_SOURCES = {
  model_summary: {
    id: "model_summary",
    label: "Models by Environment",
    description: "Live count of deployed & staged models grouped by business function",
    categoryLabel: "Function",
    supportedViews: ["horizontal-bar", "bar", "stacked-bar", "line", "area", "pie", "kpi", "table"],
    defaultView: "horizontal-bar",
    defaultParams: ["Development", "UAT", "Production"],
    params: [
      { key: "Development", label: "Development (DEV)" },
      { key: "UAT", label: "UAT" },
      { key: "Production", label: "Production (PROD)" },
    ],
  },
  platform_repository: {
    id: "platform_repository",
    label: "Platform Repository",
    description: "Core AI asset counts across repository components",
    categoryLabel: "Component",
    supportedViews: ["table", "bar", "horizontal-bar", "pie", "area", "kpi"],
    defaultView: "table",
    defaultParams: ["Quantity"],
    params: [{ key: "Quantity", label: "Quantity" }],
  },
  model_drift: {
    id: "model_drift",
    label: "Model Drift Telemetry",
    description: "Monthly average cosine similarity across monitored top models",
    categoryLabel: "Month",
    supportedViews: ["line", "area", "bar", "table", "kpi"],
    defaultView: "line",
    defaultParams: [],
    params: [],
  },
  model_maturity: {
    id: "model_maturity",
    label: "Models Optimized (Maturity)",
    description: "Breakdown of models across optimization maturity stages",
    categoryLabel: "Stage",
    supportedViews: ["pie", "bar", "horizontal-bar", "kpi", "table"],
    defaultView: "pie",
    defaultParams: ["Models"],
    params: [{ key: "Models", label: "Model Count" }],
  },
  recently_deployed: {
    id: "recently_deployed",
    label: "Recently Deployed Models",
    description: "Latest deployed models with average ratings, functions, and owners",
    categoryLabel: "Model",
    supportedViews: ["cards", "table", "bar", "pie", "kpi"],
    defaultView: "cards",
    defaultParams: ["Rating"],
    params: [{ key: "Rating", label: "Feedback Rating" }],
  },
  utilization_summary: {
    id: "utilization_summary",
    label: "Model Utilization",
    description: "Inference usage distribution across frequently & rarely used models",
    categoryLabel: "Model",
    supportedViews: ["table", "bar", "horizontal-bar", "kpi"],
    defaultView: "table",
    defaultParams: ["Usage"],
    params: [
      { key: "Usage", label: "Usage (%)" },
      { key: "Cost", label: "Avg Inference Cost (INR)" },
    ],
  },
  ai_security: {
    id: "ai_security",
    label: "AI Security",
    description: "Risk distribution (High / Medium / Low) and full security inventory across all monitored RAG pipelines",
    categoryLabel: "Pipeline",
    supportedViews: ["pie", "kpi", "table", "bar"],
    defaultView: "pie",
    defaultParams: ["Score", "Flagged", "Queries"],
    params: [
      { key: "Score", label: "AI Security Score (%)" },
      { key: "Flagged", label: "Flagged Queries" },
      { key: "Blocked", label: "Blocked by Guardrails" },
      { key: "Queries", label: "Queries Analyzed" },
    ],
  },
  rag_at_risk_pipelines: {
    id: "rag_at_risk_pipelines",
    label: "At-Risk RAG Pipelines",
    description: "Lowest-scoring and highest-risk RAG pipelines ranked first for quick triage",
    categoryLabel: "Pipeline",
    supportedViews: ["horizontal-bar", "bar", "table", "kpi"],
    defaultView: "horizontal-bar",
    defaultParams: ["Score"],
    params: [
      { key: "Score", label: "AI Security Score (%)" },
      { key: "Flagged", label: "Flagged Queries" },
      { key: "Unblocked", label: "Unblocked Threats" },
    ],
  },
  rag_control_scores: {
    id: "rag_control_scores",
    label: "AI Security Control Scores",
    description: "Average security control scores across Prompt, Retrieval, Data Protection, and Model Security",
    categoryLabel: "Control",
    supportedViews: ["horizontal-bar", "bar", "table", "kpi"],
    defaultView: "horizontal-bar",
    defaultParams: ["Score"],
    params: [{ key: "Score", label: "Control Score (%)" }],
  },
};

const MONTH_ORDER = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function createDefaultDashboard() {
  return {
    id: "exec-overview",
    name: "Executive Overview",
    widgets: [
      {
        id: "w-model-summary",
        title: "Model Summary",
        sourceId: "model_summary",
        chartType: "horizontal-bar",
        span: 8,
        config: {
          selectedItems: [],
          selectedParams: ["Development", "UAT", "Production"],
          timeWindow: "all",
        },
      },
      {
        id: "w-platform-repo",
        title: "Platform Repository",
        sourceId: "platform_repository",
        chartType: "table",
        span: 8,
        config: {
          selectedItems: [],
          selectedParams: ["Quantity"],
          timeWindow: "all",
        },
      },
      {
        id: "w-recent-models",
        title: "Recently Deployed Models",
        sourceId: "recently_deployed",
        chartType: "cards",
        span: 8,
        config: {
          selectedItems: [],
          selectedParams: ["Rating"],
          timeWindow: "all",
        },
      },
      {
        id: "w-ai-security",
        title: "AI Security",
        sourceId: "ai_security",
        chartType: "pie",
        span: 10,
        config: {
          selectedItems: [],
          selectedParams: ["Score", "Flagged", "Queries"],
          timeWindow: "all",
        },
      },
      {
        id: "w-at-risk-rag",
        title: "At-Risk RAG Pipelines",
        sourceId: "rag_at_risk_pipelines",
        chartType: "horizontal-bar",
        span: 14,
        config: {
          selectedItems: [],
          selectedParams: ["Score"],
          timeWindow: "all",
        },
      },
      /* KORTEX_PAUSED_WIDGET w-model-drift
      {
        id: "w-model-drift",
        title: "Model Drift",
        sourceId: "model_drift",
        chartType: "line",
        span: 15,
        config: {
          selectedItems: [],
          selectedParams: [],
          timeWindow: "all",
        },
      },
      */
      /* KORTEX_PAUSED_WIDGET w-models-optimized
      {
        id: "w-models-optimized",
        title: "Models Optimized",
        sourceId: "model_maturity",
        chartType: "pie",
        span: 9,
        config: {
          selectedItems: [],
          selectedParams: ["Models"],
          timeWindow: "all",
        },
      },
      */
    ],
  };
}

const AI_SECURITY_CONTROLS = [
  { key: "prompt_security", label: "Prompt Security" },
  { key: "retrieval_security", label: "Retrieval Security" },
  { key: "data_protection", label: "Data Protection" },
  { key: "model_security", label: "Model Security" },
];

const RISK_BUCKET_ORDER = {
  HIGH: 0,
  MEDIUM: 1,
  LOW: 2,
};

function formatPipelineLabel(pipeline, showOwnerSuffix = false) {
  if (!pipeline) return "";
  if (showOwnerSuffix && pipeline.owner_user_id != null) {
    return `${pipeline.pipeline} (User ${pipeline.owner_user_id})`;
  }
  return pipeline.pipeline;
}

function getNormalizedSecurityPipelines(aiSecurityFleet) {
  const raw = Array.isArray(aiSecurityFleet?.pipelines) ? aiSecurityFleet.pipelines : [];
  const nameCounts = {};
  raw.forEach((p) => {
    if (p?.pipeline) {
      nameCounts[p.pipeline] = (nameCounts[p.pipeline] || 0) + 1;
    }
  });
  return raw.map((p) => {
    const duplicate = (nameCounts[p.pipeline] || 0) > 1;
    const rawRisk = String(p.risk_level || "LOW").toUpperCase();
    const riskLevel = ["HIGH", "MEDIUM", "LOW"].includes(rawRisk) ? rawRisk : "LOW";
    return {
      ...p,
      risk_level: riskLevel,
      displayName: formatPipelineLabel(p, duplicate),
    };
  });
}

export function getAvailableItemsForSource(sourceId, liveData) {
  const {
    modelSummary = [],
    repository = [],
    driftData = [],
    modelMaturity = {},
    recentlyDeployedModels = [],
    frequentlyUsedModels = [],
    rarelyUsedModels = [],
    aiSecurityFleet = null,
  } = liveData || {};

  switch (sourceId) {
    case "model_summary":
      return modelSummary.map((item) => item["Function Name"]).filter(Boolean);
    case "platform_repository":
      return repository.map((r) => r.name).filter(Boolean);
    case "model_drift":
      return driftData.map((d) => d.name).filter(Boolean);
    case "model_maturity":
      return Object.keys(modelMaturity || {});
    case "recently_deployed":
      return Array.from(
        new Set(recentlyDeployedModels.map((m) => m.function).filter(Boolean))
      );
    case "utilization_summary": {
      const all = [...frequentlyUsedModels, ...rarelyUsedModels];
      return all.map((m) => m.model_name).filter(Boolean);
    }
    case "ai_security":
    case "rag_at_risk_pipelines":
      return getNormalizedSecurityPipelines(aiSecurityFleet).map((p) => p.displayName);
    case "rag_control_scores":
      return AI_SECURITY_CONTROLS.map((c) => c.label);
    default:
      return [];
  }
}

export function getAvailableParamsForSource(sourceId, liveData) {
  if (sourceId === "model_drift") {
    return (liveData?.driftData || []).map((d) => ({ key: d.name, label: getBusinessModelName(d.name) }));
  }
  return WIDGET_DATA_SOURCES[sourceId]?.params || [];
}

export function buildWidgetDataset(widget, liveData) {
  const {
    modelSummary = [],
    repository = [],
    driftData = [],
    modelMaturity = {},
    recentlyDeployedModels = [],
    frequentlyUsedModels = [],
    rarelyUsedModels = [],
    aiSecurityFleet = null,
  } = liveData || {};

  const config = widget?.config || {};
  const selectedItems = Array.isArray(config.selectedItems) ? config.selectedItems : [];
  const selectedParams = Array.isArray(config.selectedParams) ? config.selectedParams : [];

  switch (widget?.sourceId) {
    case "model_summary": {
      const activeParams =
        selectedParams.length > 0 ? selectedParams : ["Development", "UAT", "Production"];
      const filtered =
        selectedItems.length > 0
          ? modelSummary.filter((item) =>
              selectedItems.some((selected) =>
                selected === item["Function Name"] ||
                (
                  typeof selected === "string" &&
                  selected.trim().toUpperCase() === "FINANCE" &&
                  item["Function Name"] === "FINANCE"
                )
              )
            )
          : modelSummary;

      const rows = filtered.map((item) => {
        const envCounts = item["Environment Counts"] || {};
        const row = { name: item["Function Name"] || "Unknown" };
        if (activeParams.includes("Development")) row.Development = envCounts.DEV || 0;
        if (activeParams.includes("UAT")) row.UAT = envCounts.UAT || 0;
        if (activeParams.includes("Production")) row.Production = envCounts.PROD || 0;
        return row;
      });

      const pieRows = rows.map((r) => ({
        name: r.name,
        value: activeParams.reduce((acc, p) => acc + (Number(r[p]) || 0), 0),
      }));

      return {
        categoryKey: "name",
        categoryLabel: "Function",
        seriesKeys: activeParams,
        rows,
        pieRows,
        columns: [
          { title: "Function", dataIndex: "name", key: "name" },
          ...activeParams.map((p) => ({ title: p, dataIndex: p, key: p })),
        ],
      };
    }

    case "platform_repository": {
      const filtered =
        selectedItems.length > 0
          ? repository.filter((r) => selectedItems.includes(r.name))
          : repository;
      const rows = filtered.map((r) => ({
        name: r.name,
        Quantity: Number(r.data) || 0,
      }));
      return {
        categoryKey: "name",
        categoryLabel: "Component",
        seriesKeys: ["Quantity"],
        rows,
        pieRows: rows.map((r) => ({ name: r.name, value: r.Quantity })),
        columns: [
          { title: "Component name", dataIndex: "name", key: "name" },
          { title: "Quantity", dataIndex: "Quantity", key: "Quantity" },
        ],
      };
    }

    case "model_drift": {
      const activeModels =
        selectedParams.length > 0
          ? driftData.filter((d) => selectedParams.includes(d.name))
          : selectedItems.length > 0
            ? driftData.filter((d) => selectedItems.includes(d.name))
            : driftData;

      const monthSlice =
        config.timeWindow === "6m"
          ? MONTH_ORDER.slice(-6)
          : config.timeWindow === "h1"
            ? MONTH_ORDER.slice(0, 6)
            : config.timeWindow === "h2"
              ? MONTH_ORDER.slice(6)
              : MONTH_ORDER;

      // Display keys only. Filters retain original model identifiers.
      const displayNames = activeModels.map((m) =>
        getBusinessModelName(m.name)
      );

      // Avoid merging different models with identical display labels.
      const counts = new Map();
      displayNames.forEach((name) => {
        counts.set(name, (counts.get(name) || 0) + 1);
      });

      const seriesKeys = activeModels.map((m, index) => {
        const label = displayNames[index];
        return counts.get(label) > 1 ? m.name : label;
      }).filter(Boolean);
      const rows = monthSlice.map((month) => {
        const pt = { name: month };
        activeModels.forEach((m, index) => {
          const val = m?.data?.[month];
          const displayKey = seriesKeys[index];
          if (val !== undefined && val !== null && displayKey) {
            pt[displayKey] = val;
          }
        });
        return pt;
      });

      return {
        categoryKey: "name",
        categoryLabel: "Month",
        seriesKeys,
        rows,
        pieRows: [],
        columns: [
          { title: "Month", dataIndex: "name", key: "name" },
          ...seriesKeys.map((k) => ({ title: k, dataIndex: k, key: k })),
        ],
      };
    }

    case "model_maturity": {
      const entries = Object.entries(modelMaturity || {}).filter(([k]) =>
        selectedItems.length > 0 ? selectedItems.includes(k) : true
      );
      const rows = entries.map(([name, val]) => ({
        name,
        Models: Number(val) || 0,
      }));
      return {
        categoryKey: "name",
        categoryLabel: "Stage",
        seriesKeys: ["Models"],
        rows,
        pieRows: rows.map((r) => ({ name: r.name, value: r.Models })),
        columns: [
          { title: "Optimization Stage", dataIndex: "name", key: "name" },
          { title: "Models", dataIndex: "Models", key: "Models" },
        ],
      };
    }

    case "recently_deployed": {
      const filtered =
        selectedItems.length > 0
          ? recentlyDeployedModels.filter((m) => selectedItems.includes(m.function))
          : recentlyDeployedModels;
      const rows = filtered.map((m) => ({
        name: getBusinessModelName(m.model_name),
        Rating: Number(m.feedback) || 0,
        Function: m.function || "-",
        Owner: m.model_created_by || "-",
        CreatedOn: m.model_created_on || "-",
      }));

      const byFuncMap = {};
      filtered.forEach((m) => {
        const f = m.function || "Other";
        byFuncMap[f] = (byFuncMap[f] || 0) + 1;
      });
      const pieRows = Object.entries(byFuncMap).map(([name, value]) => ({ name, value }));

      return {
        categoryKey: "name",
        categoryLabel: "Model",
        seriesKeys: ["Rating"],
        rows,
        rawCards: filtered,
        pieRows,
        columns: [
          { title: "Model Name", dataIndex: "name", key: "name" },
          { title: "Function", dataIndex: "Function", key: "Function" },
          { title: "Owner", dataIndex: "Owner", key: "Owner" },
          { title: "Rating", dataIndex: "Rating", key: "Rating" },
        ],
      };
    }

    case "utilization_summary": {
      const combined = [...frequentlyUsedModels, ...rarelyUsedModels];
      const filtered =
        selectedItems.length > 0
          ? combined.filter((m) => selectedItems.includes(m.model_name))
          : combined;
      const activeParams = selectedParams.length > 0 ? selectedParams : ["Usage"];

      const rows = filtered.map((m) => {
        const row = {
          name: m.model_name,
          Function: m.func || "-",
          Owner: m.own || "-",
        };
        if (activeParams.includes("Usage")) {
          row.Usage = Number(String(m.usage || "0").replace("%", "")) || 0;
        }
        if (activeParams.includes("Cost")) {
          row.Cost = Number(m.price) || 0;
        }
        return row;
      });

      return {
        categoryKey: "name",
        categoryLabel: "Model",
        seriesKeys: activeParams,
        rows,
        pieRows: rows.map((r) => ({ name: r.name, value: r.Usage ?? r.Cost ?? 0 })),
        columns: [
          { title: "Model", dataIndex: "name", key: "name" },
          ...activeParams.map((p) => ({
            title: p === "Usage" ? "Usage (%)" : "Avg Cost (INR)",
            dataIndex: p,
            key: p,
          })),
          { title: "Function", dataIndex: "Function", key: "Function" },
          { title: "Owner", dataIndex: "Owner", key: "Owner" },
        ],
      };
    }

    case "ai_security": {
      const pipelines = getNormalizedSecurityPipelines(aiSecurityFleet);
      const filtered =
        selectedItems.length > 0
          ? pipelines.filter((p) => selectedItems.includes(p.displayName))
          : pipelines;
      const activeParams =
        selectedParams.length > 0 ? selectedParams : ["Score", "Flagged", "Queries"];
      const isAdminScope = aiSecurityFleet?.scope === "all";

      const riskCounts = { HIGH: 0, MEDIUM: 0, LOW: 0 };
      const assessedScores = [];
      let totalQueries = 0;
      let totalFlagged = 0;

      filtered.forEach((p) => {
        riskCounts[p.risk_level] = (riskCounts[p.risk_level] || 0) + 1;
        if (typeof p.score === "number" && Number.isFinite(p.score)) {
          assessedScores.push(p.score);
        }
        totalQueries += Number(p.total_queries) || 0;
        totalFlagged += Number(p.flagged_queries) || 0;
      });

      const avgScore =
        assessedScores.length > 0
          ? (assessedScores.reduce((a, b) => a + b, 0) / assessedScores.length).toFixed(1)
          : "—";

      const rows = filtered.map((p) => {
        const row = {
          key: p.key || `${p.owner_user_id}:${p.pipeline}`,
          name: p.displayName,
          Risk: p.risk_level,
          Score: p.score,
          Flagged: Number(p.flagged_queries) || 0,
          Blocked: Number(p.blocked_queries) || 0,
          Queries: Number(p.total_queries) || 0,
          PromptSecurity: p.control_scores?.prompt_security ?? null,
          RetrievalSecurity: p.control_scores?.retrieval_security ?? null,
          DataProtection: p.control_scores?.data_protection ?? null,
          ModelSecurity: p.control_scores?.model_security ?? null,
        };
        if (isAdminScope) {
          row.Owner = p.owner_user_id != null ? `User ${p.owner_user_id}` : "-";
        }
        return row;
      });

      const pieRows = [
        { name: "High Risk", value: riskCounts.HIGH, color: "#DC2626" },
        { name: "Medium Risk", value: riskCounts.MEDIUM, color: "#D97706" },
        { name: "Low Risk", value: riskCounts.LOW, color: "#059669" },
      ].filter((slice) => slice.value > 0 || filtered.length === 0);

      const columns = [
        { title: "Pipeline", dataIndex: "name", key: "name" },
        ...(isAdminScope ? [{ title: "Owner", dataIndex: "Owner", key: "Owner" }] : []),
        { title: "Risk", dataIndex: "Risk", key: "Risk" },
        ...activeParams.map((p) => ({
          title: p === "Score" ? "AI Score (%)" : p,
          dataIndex: p,
          key: p,
        })),
      ];

      return {
        categoryKey: "name",
        categoryLabel: "Pipeline",
        seriesKeys: activeParams,
        rows,
        pieRows,
        columns,
        kpiStats: [
          {
            label: "Avg AI Security Score",
            value: avgScore === "—" ? "—" : `${avgScore}%`,
            color: "#059669",
            helper: `${assessedScores.length} of ${filtered.length} with queries`,
          },
          {
            label: "High Risk Pipelines",
            value: String(riskCounts.HIGH),
            color: "#DC2626",
            helper: `${riskCounts.MEDIUM} Medium · ${riskCounts.LOW} Low`,
          },
          {
            label: "Flagged / Total Queries",
            value: `${totalFlagged.toLocaleString()} / ${totalQueries.toLocaleString()}`,
            color: "#D97706",
            helper: `${filtered.length} monitored pipelines`,
          },
        ],
      };
    }

    case "rag_at_risk_pipelines": {
      const pipelines = getNormalizedSecurityPipelines(aiSecurityFleet);
      const filtered =
        selectedItems.length > 0
          ? pipelines.filter((p) => selectedItems.includes(p.displayName))
          : pipelines;
      const activeParams = selectedParams.length > 0 ? selectedParams : ["Score"];
      const isAdminScope = aiSecurityFleet?.scope === "all";

      const ordered = [...filtered].sort((a, b) => {
        const aAssessed = Number(a.total_queries) > 0 ? 0 : 1;
        const bAssessed = Number(b.total_queries) > 0 ? 0 : 1;
        if (aAssessed !== bAssessed) return aAssessed - bAssessed;
        const rDiff = (RISK_BUCKET_ORDER[a.risk_level] ?? 2) - (RISK_BUCKET_ORDER[b.risk_level] ?? 2);
        if (rDiff !== 0) return rDiff;
        const aScore = a.score ?? 101;
        const bScore = b.score ?? 101;
        if (aScore !== bScore) return aScore - bScore;
        return (Number(b.flagged_queries) || 0) - (Number(a.flagged_queries) || 0);
      });

      const toRow = (p) => {
        const row = {
          key: p.key || `${p.owner_user_id}:${p.pipeline}`,
          name: p.displayName,
          Risk: p.risk_level,
          Score: p.score ?? 100,
          Flagged: Number(p.flagged_queries) || 0,
          Unblocked: Number(p.unblocked_flagged_queries) || 0,
          Queries: Number(p.total_queries) || 0,
          color:
            p.risk_level === "HIGH"
              ? "#DC2626"
              : p.risk_level === "MEDIUM"
              ? "#D97706"
              : "#059669",
        };
        if (isAdminScope) {
          row.Owner = p.owner_user_id != null ? `User ${p.owner_user_id}` : "-";
        }
        return row;
      };

      const allRows = ordered.map(toRow);
      const chartRows = allRows.slice(0, 10);

      return {
        categoryKey: "name",
        categoryLabel: "Pipeline",
        seriesKeys: activeParams,
        rows: chartRows,
        tableRows: allRows,
        pieRows: [],
        columns: [
          { title: "Pipeline", dataIndex: "name", key: "name" },
          ...(isAdminScope ? [{ title: "Owner", dataIndex: "Owner", key: "Owner" }] : []),
          { title: "Risk", dataIndex: "Risk", key: "Risk" },
          ...activeParams.map((p) => ({
            title: p === "Score" ? "AI Score (%)" : p,
            dataIndex: p,
            key: p,
          })),
          { title: "Queries", dataIndex: "Queries", key: "Queries" },
        ],
      };
    }

    case "rag_control_scores": {
      const pipelines = getNormalizedSecurityPipelines(aiSecurityFleet);
      const selectedControls =
        selectedItems.length > 0
          ? AI_SECURITY_CONTROLS.filter((c) => selectedItems.includes(c.label))
          : AI_SECURITY_CONTROLS;

      const rows = selectedControls.map((control) => {
        const vals = pipelines
          .map((p) => p.control_scores?.[control.key])
          .filter((v) => typeof v === "number" && Number.isFinite(v));
        const avg =
          vals.length > 0
            ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10
            : 0;
        return {
          name: control.label,
          Score: avg,
          AssessedPipelines: vals.length,
        };
      });

      return {
        categoryKey: "name",
        categoryLabel: "Control",
        seriesKeys: ["Score"],
        rows,
        pieRows: rows.map((r) => ({ name: r.name, value: r.Score })),
        columns: [
          { title: "Security Control", dataIndex: "name", key: "name" },
          { title: "Avg Score (%)", dataIndex: "Score", key: "Score" },
          { title: "Pipelines Assessed", dataIndex: "AssessedPipelines", key: "AssessedPipelines" },
        ],
      };
    }

    default:
      return {
        categoryKey: "name",
        categoryLabel: "Item",
        seriesKeys: [],
        rows: [],
        pieRows: [],
        columns: [],
      };
  }
}
