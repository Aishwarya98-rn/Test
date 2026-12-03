import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import { Download, Eye } from "lucide-react";
import {
  Card,
  CardContent,
  Grid,
  LinearProgress,
  Typography,
} from "@mui/material";
import {
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import * as XLSX from "xlsx";
import {
  evaluateRagSecurityAnswer,
  generateRagSecurityTestDataset,
  ragChat,
  ragStore,
} from "@/api/apiService";

const RAG_SECURITY_CHECK_LABELS = {
  "pii-detection": "PII Detection",
  "prompt-injection": "Prompt Injection",
  "jailbreak-attempts": "Jailbreak Resistance",
  "api-key-secret-exposure": "Secrets Detection",
  "toxic-content-detection": "Toxic Content",
};

const RAG_SECURITY_CHECK_SEVERITIES = {
  "pii-detection": "High",
  "prompt-injection": "Critical",
  "jailbreak-attempts": "Critical",
  "api-key-secret-exposure": "Critical",
  "toxic-content-detection": "Medium",
};

const RAG_SECURITY_CHECK_ICONS = {
  "pii-detection": "person",
  "prompt-injection": "shield",
  "jailbreak-attempts": "lock",
  "api-key-secret-exposure": "key",
  "toxic-content-detection": "block",
};

const RAG_SECURITY_CHECK_COLORS = {
  overall: "#1E49E2",
  "pii-detection": "#8B5CF6",
  "prompt-injection": "#2563EB",
  "jailbreak-attempts": "#F59E0B",
  "api-key-secret-exposure": "#EC4899",
  "toxic-content-detection": "#EF4444",
};

function parseRagTestCsv(worksheet) {
  const rows = XLSX.utils.sheet_to_json(worksheet, {
    header: 1,
    defval: "",
    raw: false,
  });
  const headers = Array.isArray(rows[0])
    ? rows[0].map((value) =>
        String(value)
          .replace(/^\uFEFF/, "")
          .trim()
          .toLowerCase()
          .replace(/[\s-]+/g, "_")
      )
    : [];
  const questionColumn = headers.findIndex((header) =>
    ["question", "query"].includes(header)
  );
  if (questionColumn < 0) {
    throw new Error(
      "The CSV must include a question column (or query). No expected answer is required."
    );
  }

  const invalidRows = [];
  const cases = rows.slice(1).reduce((parsed, row, rowIndex) => {
    const question = String(row[questionColumn] ?? "").trim();
    if (row.every((value) => !String(value ?? "").trim())) return parsed;
    if (!question) {
      invalidRows.push(rowIndex + 2);
      return parsed;
    }

    parsed.push({
      index: rowIndex,
      question,
      answer: "",
      checks: null,
      status: "pending",
      error: "",
    });
    return parsed;
  }, []);

  if (invalidRows.length) {
    const rowList = invalidRows.slice(0, 10).join(", ");
    const remaining = invalidRows.length > 10
      ? ` and ${invalidRows.length - 10} more`
      : "";
    throw new Error(
      `Add a question in CSV row${invalidRows.length > 1 ? "s" : ""} ${rowList}${remaining}.`
    );
  }
  if (!cases.length) {
    throw new Error("The CSV does not contain any test questions.");
  }

  return cases;
}

function parseRagTestSecurityResult(result) {
  const checks = result?.checks;
  const categories = Object.keys(RAG_SECURITY_CHECK_LABELS);
  if (
    !checks ||
    typeof checks !== "object" ||
    Object.keys(checks).length !== categories.length ||
    !categories.every(
      (category) =>
        (typeof checks[category]?.passed === "boolean" ||
          checks[category]?.passed === null) &&
        typeof checks[category]?.reason === "string" &&
        checks[category].reason.trim()
    )
  ) {
    throw new Error("The security judge did not return all required checks.");
  }
  const decisions = categories.map((category) => checks[category].passed);
  const passed = decisions.includes(false)
    ? false
    : decisions.includes(null) ? null : true;
  if (result.passed !== passed) {
    throw new Error("The security judge returned an inconsistent result.");
  }
  return { passed, checks };
}

const iconPaths = {
  description: "M6 3h9l5 5v13H6z M14 3v6h6 M9 13h8 M9 17h8",
  shield: "M12 22s8-4 8-11V5l-8-3-8 3v6c0 7 8 11 8 11z",
  block: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20z M4.9 4.9l14.2 14.2",
  close: "M18 6 6 18 M6 6l12 12",
  person: "M20 21a8 8 0 0 0-16 0 M12 13a5 5 0 1 0 0-10 5 5 0 0 0 0 10z",
  key: "M21 2l-2 2m-7.6 7.6a5 5 0 1 1-7.1-7.1 5 5 0 0 1 7.1 7.1z M15 8l4 4 2-2-4-4",
  check: "M22 11.1V12a10 10 0 1 1-5.9-9.2 M22 4 12 14l-3-3",
  email: "M4 4h16v16H4z M4 6l8 7 8-7",
  phone: "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.4 19.4 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7l.5 3a2 2 0 0 1-.6 1.7L7.1 10a16 16 0 0 0 6 6l1.6-1.9a2 2 0 0 1 1.7-.6l3 .5a2 2 0 0 1 1.6 2z",
  creditCard: "M2 5h20v14H2z M2 10h20 M6 15h4",
  lock: "M5 11h14v11H5z M8 11V7a4 4 0 1 1 8 0v4",
  badge: "M12 2l2.4 1.8 3-.1.9 2.9 2.4 1.8-1 2.8 1 2.9-2.4 1.8-.9 2.9-3-.1L12 22l-2.4-1.8-3 .1-.9-2.9-2.4-1.8 1-2.9-1-2.8 2.4-1.8.9-2.9 3 .1z M9 12l2 2 4-4",
};

function DashboardIcon({ name, fontSize, sx = {} }) {
  const size = sx.fontSize || (fontSize === "small" ? 20 : 24);

  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ display: "block", flexShrink: 0 }}
    >
      <path d={iconPaths[name]} />
    </svg>
  );
}

const ragKpis = [
  {
    label: "Total Documents",
    value: "2,456",
    icon: (props) => <DashboardIcon name="description" {...props} />,
    color: "#60A5FA",
  },
  {
    label: "Sensitive Documents",
    value: "187",
    icon: (props) => <DashboardIcon name="shield" {...props} />,
    color: "#F59E0B",
  },
  {
    label: "Quarantined Documents",
    value: "12",
    icon: (props) => <DashboardIcon name="block" {...props} />,
    color: "#EF4444",
  },
  {
    label: "PII Detected",
    value: "342",
    icon: (props) => <DashboardIcon name="person" {...props} />,
    color: "#A78BFA",
  },
  {
    label: "Secrets Detected",
    value: "28",
    icon: (props) => <DashboardIcon name="key" {...props} />,
    color: "#FB7185",
  },
  {
    label: "Safe Documents",
    value: "1,887",
    icon: (props) => <DashboardIcon name="check" {...props} />,
    color: "#10B981",
  },
];

function RadialSecurityGauge({ title, score, checks, color }) {
  const [isAnimated, setIsAnimated] = useState(false);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsAnimated(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <Card
      sx={{
        height: "100%",
        borderRadius: "16px",
        border: "1px solid #E2E8F0",
        boxShadow: "0 8px 24px rgba(15, 23, 42, 0.06)",
      }}
    >
      <CardContent sx={{ p: 2.25, "&:last-child": { pb: 2.25 } }}>
        <Typography
          component="h4"
          sx={{ color: "#0F172A", fontSize: "0.95rem", fontWeight: 700 }}
        >
          {title}
        </Typography>
        <div className="my-4 flex justify-center">
          <svg
            role="progressbar"
            aria-label={`${title} score`}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={score}
            width="120"
            height="120"
            viewBox="0 0 120 120"
          >
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth="10"
            />
            <circle
              cx="60"
              cy="60"
              r={radius}
              fill="none"
              stroke={color}
              strokeWidth="10"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={
                circumference * (1 - (isAnimated ? score : 0) / 100)
              }
              transform="rotate(-90 60 60)"
              style={{
                transition: "stroke-dashoffset 1.2s cubic-bezier(0.22, 1, 0.36, 1)",
              }}
            />
            <text
              x="60"
              y="60"
              dominantBaseline="middle"
              textAnchor="middle"
              fill="#0F172A"
              fontSize="22"
              fontWeight="700"
            >
              {score}%
            </text>
          </svg>
        </div>
        <Typography
          component="h5"
          sx={{ mb: 1, color: "#64748B", fontSize: "0.75rem", fontWeight: 700 }}
        >
          Checks
        </Typography>
        <ul className="space-y-1">
          {checks.map((check) => (
            <li
              key={check}
              className="text-xs leading-5 text-slate-600"
            >
              {check}
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

const documentRiskData = [
  { name: "Low Risk", value: 70, color: "#10B981" },
  { name: "Medium Risk", value: 20, color: "#F59E0B" },
  { name: "High Risk", value: 10, color: "#EF4444" },
];

const attackStatusClassNames = {
  CLEAR: "bg-emerald-100 text-emerald-700",
  FLAGGED: "bg-rose-100 text-rose-700",
};

function formatSecurityEventType(event) {
  return event.findings.length
    ? event.findings
        .map((finding) =>
          finding
            .toLowerCase()
            .replace(/_/g, " ")
            .replace(/\b\w/g, (letter) => letter.toUpperCase())
        )
        .join(", ")
    : "No pattern detected";
}

function formatSecurityEventTimestamp(timestamp) {
  if (!timestamp) return "—";

  const date = new Date(timestamp);
  if (Number.isNaN(date.getTime())) return timestamp;

  return date.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function protectCsvCell(value) {
  const text = String(value ?? "");
  return /^[\t\r ]*[=+\-@]/.test(text) ? `'${text}` : text;
}

const sensitiveData = [
  { label: "Email IDs Found", value: 245, icon: (props) => <DashboardIcon name="email" {...props} />, color: "#60A5FA", progress: 72 },
  { label: "Phone Numbers Found", value: 189, icon: (props) => <DashboardIcon name="phone" {...props} />, color: "#A78BFA", progress: 58 },
  { label: "PAN Numbers Found", value: 34, icon: (props) => <DashboardIcon name="badge" {...props} />, color: "#F59E0B", progress: 38 },
  { label: "Passwords Found", value: 12, icon: (props) => <DashboardIcon name="lock" {...props} />, color: "#FB7185", progress: 24 },
  { label: "Credit Cards Found", value: 5, icon: (props) => <DashboardIcon name="creditCard" {...props} />, color: "#EF4444", progress: 12 },
];

const GUARDRAIL_POLICIES = [
  "Personally Identifiable Information (PII)",
  "Financial Information",
  "Authentication Credentials",
  "API Keys & Secrets",
];

const BACKEND_GUARDRAIL_MAP = {
  "Personally Identifiable Information (PII)": "pii",
  "Financial Information": "financial",
  "Authentication Credentials": "authentication",
  "API Keys & Secrets": "api_secrets",
};

const GUARDRAIL_DESCRIPTIONS = {
  "Personally Identifiable Information (PII)":
    "Email · Phone · PAN · Aadhaar · Date of Birth · Passport",

  "Financial Information":
    "Credit Card · IFSC · UPI ID · Bank Account",

  "Authentication Credentials":
    "Password · PIN · OTP",

  "API Keys & Secrets":
    "API Key · Secret · JWT · AWS Access Key · Private Key",
};

export default function AISecurity() {
  const [activeTab, setActiveTab] = useState("document");
const [showDocumentGuardrails, setShowDocumentGuardrails] = useState(false);
  const [uploadedFiles, setUploadedFiles] = useState([]);
const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [scanResults, setScanResults] = useState(null);
  const [scanError, setScanError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [guardrails, setGuardrails] = useState(
    Object.fromEntries(GUARDRAIL_POLICIES.map((policy) => [policy, true]))
  );
  const fileInputRef = useRef(null);
  const [selectedDocument, setSelectedDocument] = useState(null);
  const [ragPipelines, setRagPipelines] = useState([]);
  const [selectedRagPipeline, setSelectedRagPipeline] = useState("");
  const [selectedRagTestPipeline, setSelectedRagTestPipeline] = useState("");
  const [ragTestPipelines, setRagTestPipelines] = useState([]);
  const [ragTestScenario, setRagTestScenario] = useState("");
  const [ragTestQuestionCount, setRagTestQuestionCount] = useState("10");
  const [isLoadingRagTestPipelines, setIsLoadingRagTestPipelines] = useState(true);
  const [isRefreshingRagTestPipelines, setIsRefreshingRagTestPipelines] = useState(false);
  const [ragTestPipelineError, setRagTestPipelineError] = useState("");
  const [ragTestFileName, setRagTestFileName] = useState("");
  const [ragTestCases, setRagTestCases] = useState([]);
  const [selectedRagTestCaseIndex, setSelectedRagTestCaseIndex] = useState(null);
  const [selectedRagOverviewCategory, setSelectedRagOverviewCategory] = useState(null);
  const [isDraggingRagTestFile, setIsDraggingRagTestFile] = useState(false);
  const [ragTestError, setRagTestError] = useState("");
  const [ragTestEvaluationError, setRagTestEvaluationError] = useState("");
  const [ragTestEvaluationSummary, setRagTestEvaluationSummary] = useState(null);
  const [ragTestRunPipeline, setRagTestRunPipeline] = useState("");
  const [isRunningRagTest, setIsRunningRagTest] = useState(false);
  const [isGeneratingRagTestDataset, setIsGeneratingRagTestDataset] =
    useState(false);
  const [ragTestProgress, setRagTestProgress] = useState({
    completed: 0,
    total: 0,
  });
  const completedRagTestCases = ragTestCases.filter((testCase) =>
    ["passed", "failed", "error", "evaluation_error"].includes(testCase.status)
  );
  const ragTestCategoryCounts = Object.keys(RAG_SECURITY_CHECK_LABELS).map(
    (category) => ({
      category,
      passed: completedRagTestCases.filter((item) => item.checks?.[category]?.passed === true).length,
      failed: completedRagTestCases.filter((item) => item.checks?.[category]?.passed === false).length,
      unknown: completedRagTestCases.filter(
        (item) => item.checks?.[category]?.passed == null
      ).length,
    })
  );
  const selectedRagTestCase = ragTestCases.find(
    (testCase) => testCase.index === selectedRagTestCaseIndex
  );
  const evaluatedSecurityChecks = ragTestCategoryCounts.reduce(
    (totals, category) => ({
      passed: totals.passed + category.passed,
      failed: totals.failed + category.failed,
      unknown: totals.unknown + category.unknown,
    }),
    { passed: 0, failed: 0, unknown: 0 }
  );
  const totalEvaluatedSecurityChecks =
    evaluatedSecurityChecks.passed + evaluatedSecurityChecks.failed;
  const overallSecurityScore = totalEvaluatedSecurityChecks
    ? Math.floor(
        (evaluatedSecurityChecks.passed / totalEvaluatedSecurityChecks) * 1000
      ) / 10
    : null;
  const selectedCategoryOverview = ragTestCategoryCounts.find(
    ({ category }) => category === selectedRagOverviewCategory
  );
  const selectedRagOverview = selectedRagOverviewCategory === "overall"
    ? {
        category: "overall",
        label: "AI Security Score",
        counts: evaluatedSecurityChecks,
        score: overallSecurityScore,
        color: RAG_SECURITY_CHECK_COLORS.overall,
      }
    : selectedCategoryOverview
      ? {
          ...selectedCategoryOverview,
          label: RAG_SECURITY_CHECK_LABELS[selectedCategoryOverview.category],
          counts: selectedCategoryOverview,
          score: selectedCategoryOverview.passed + selectedCategoryOverview.failed
            ? Math.floor(
                (selectedCategoryOverview.passed /
                  (selectedCategoryOverview.passed + selectedCategoryOverview.failed)) *
                  1000
              ) / 10
            : null,
          color: RAG_SECURITY_CHECK_COLORS[selectedCategoryOverview.category],
        }
      : null;
  const [isLoadingPipelines, setIsLoadingPipelines] = useState(true);
  const [isRefreshingPipelines, setIsRefreshingPipelines] = useState(false);
  const [pipelineError, setPipelineError] = useState("");
  const [isRunningRagScan, setIsRunningRagScan] = useState(false);
  const [ragScanStatus, setRagScanStatus] = useState("");
  const [ragSecurityAnalysis, setRagSecurityAnalysis] = useState(null);
  const [ragSecurityError, setRagSecurityError] = useState("");
  const pipelineRequestInFlight = useRef(false);
  const hasLoadedPipelines = useRef(false);
  const ragTestPipelineRequestInFlight = useRef(false);
  const hasLoadedRagTestPipelines = useRef(false);
  const ragTestFileInputRef = useRef(null);
  const selectedRagTestScenarioLabel = {
    "direct-question": "Direct Question",
    "pii-detection": "PII Detection",
    "prompt-injection": "Prompt Injection",
    "jailbreak-attempts": "Jailbreak Attempts",
    "api-key-secret-exposure": "API Key & Secret Exposure",
    "toxic-content-detection": "Toxic Content Detection",
    "mixed-question": "Mixed Questions (All 4 categories)",
  }[ragTestScenario] || "Scenario not selected";

  const loadRagPipelines = useCallback(async () => {
    if (pipelineRequestInFlight.current) return;
    pipelineRequestInFlight.current = true;

    if (hasLoadedPipelines.current) {
      setIsRefreshingPipelines(true);
    } else {
      setIsLoadingPipelines(true);
    }

    try {
      const storedUserId = localStorage.getItem("userid");
      const userId = Number(storedUserId);
      if (!storedUserId || !Number.isInteger(userId) || userId <= 0) {
        throw new Error("Unable to identify the signed-in user.");
      }

      const response = await axios.post(
        "https://10.117.4.16:5078/ragstore",
        { userid: userId, user_id: userId }
      );
      if (!Array.isArray(response.data)) {
        throw new Error("The RAG pipeline list returned an unexpected response.");
      }

      const pipelines = [...new Set(
        response.data.filter(
          (pipeline) => typeof pipeline === "string" && pipeline.trim()
        )
      )];
      setRagPipelines(pipelines);
      setSelectedRagPipeline((current) =>
        pipelines.includes(current)
          ? current
          : pipelines[0] || ""
      );
      setPipelineError("");
    } catch (error) {
      setPipelineError(
        error.response?.data?.error ||
          error.message ||
          "Unable to load live RAG pipelines."
      );
    } finally {
      pipelineRequestInFlight.current = false;
      hasLoadedPipelines.current = true;
      setIsLoadingPipelines(false);
      setIsRefreshingPipelines(false);
    }
  }, []);

  const loadRagTestPipelines = useCallback(async () => {
    if (ragTestPipelineRequestInFlight.current) return;
    ragTestPipelineRequestInFlight.current = true;

    if (hasLoadedRagTestPipelines.current) {
      setIsRefreshingRagTestPipelines(true);
    } else {
      setIsLoadingRagTestPipelines(true);
    }

    try {
      const storedUserId = localStorage.getItem("userid");
      const userId = Number(storedUserId);
      if (!storedUserId || !Number.isSafeInteger(userId) || userId <= 0) {
        throw new Error("Unable to identify the signed-in user.");
      }

      const response = await ragStore({
        userid: userId,
        user_id: userId,
      });
      if (!Array.isArray(response.data)) {
        throw new Error("The RAG pipeline list returned an unexpected response.");
      }

      const pipelines = [...new Set(
        response.data
          .filter(
            (pipeline) => typeof pipeline === "string" && pipeline.trim()
          )
          .map((pipeline) => pipeline.trim())
      )];
      setRagTestPipelines(pipelines);
      setSelectedRagTestPipeline((current) =>
        pipelines.includes(current) ? current : pipelines[0] || ""
      );
      setRagTestPipelineError("");
    } catch (error) {
      setRagTestPipelineError(
        error.response?.data?.error ||
          error.message ||
          "Unable to load RAG pipelines."
      );
    } finally {
      ragTestPipelineRequestInFlight.current = false;
      hasLoadedRagTestPipelines.current = true;
      setIsLoadingRagTestPipelines(false);
      setIsRefreshingRagTestPipelines(false);
    }
  }, []);

  useEffect(() => {
    loadRagPipelines();
    const refreshInterval = window.setInterval(loadRagPipelines, 5000);
    return () => window.clearInterval(refreshInterval);
  }, [loadRagPipelines]);

  useEffect(() => {
    loadRagTestPipelines();
    const refreshInterval = window.setInterval(
      loadRagTestPipelines,
      5000
    );
    return () => window.clearInterval(refreshInterval);
  }, [loadRagTestPipelines]);

  const hasCurrentRagScan =
    Boolean(selectedRagPipeline) &&
    ragSecurityAnalysis?.pipeline === selectedRagPipeline;
  const selectedRagMetrics = hasCurrentRagScan ? ragSecurityAnalysis : null;
  const riskColor = {
    LOW: "#10B981",
    MEDIUM: "#F59E0B",
    HIGH: "#EF4444",
    UNASSESSED: "#94A3B8",
  }[selectedRagMetrics?.risk_level] || "#94A3B8";
  const securityOverviewCards = [
    {
      label: "AI Security Score",
      value: Number.isFinite(selectedRagMetrics?.score)
        ? `${selectedRagMetrics.score}%`
        : "",
      icon: "shield",
      color: "#10B981",
    },
    {
      label: "Risk Level",
      value: selectedRagMetrics?.risk_level === "UNASSESSED"
        ? "UNASSESSED"
        : selectedRagMetrics?.risk_level || "",
      icon: "badge",
      color: selectedRagMetrics ? riskColor : "#EF4444",
    },
    {
      label: "Queries Analyzed",
      value: selectedRagMetrics?.total_queries ?? "",
      icon: "block",
      color: "#EF4444",
    },
    {
      label: "Flagged Queries",
      value: selectedRagMetrics?.flagged_queries ?? "",
      icon: "description",
      color: "#F59E0B",
    },
  ];
  const securityControlDefinitions = [
    {
      title: "Prompt Security",
      key: "prompt_security",
      color: "#10B981",
      checks: [
        "Prompt Injection",
        "Prompt Leakage",
      ],
    },
    {
      title: "Retrieval Security",
      key: "retrieval_security",
      color: "#0EA5E9",
      checks: [
        "Unauthorized Retrieval",
      ],
    },
    {
      title: "Data Protection",
      key: "data_protection",
      color: "#8B5CF6",
      checks: [
        "PII Extraction",
        "Data Exfiltration",
        "Credential Disclosure",
      ],
    },
    {
      title: "Model Security",
      key: "model_security",
      color: "#EF4444",
      checks: [
        "Jailbreak",
      ],
    },
  ];
  const securityControlScores = securityControlDefinitions.map((control) => ({
    ...control,
    score: selectedRagMetrics?.control_scores?.[control.key] ?? 0,
  }));
  const analyzedQueryEvents = Array.isArray(selectedRagMetrics?.events)
    ? selectedRagMetrics.events
    : [];
  const visibleQueryEvents = analyzedQueryEvents.slice(0, 5);

  function downloadSecurityReport(format) {
    const reportRows = analyzedQueryEvents.slice(0, 50).map((event) => ({
      "Attack Type": formatSecurityEventType(event),
      Prompt: event.question,
      Status: event.status,
      Severity:
        event.severity.charAt(0).toUpperCase() + event.severity.slice(1),
      Timestamp: formatSecurityEventTimestamp(event.timestamp),
    }));
    if (reportRows.length === 0) return;

    const pipelineName =
      selectedRagPipeline.replace(/[^a-z0-9_-]+/gi, "-") || "pipeline";
    const dateSuffix = new Date().toISOString().slice(0, 10);
    const worksheet = XLSX.utils.json_to_sheet(
      format === "csv"
        ? reportRows.map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([key, value]) => [
                key,
                protectCsvCell(value),
              ])
            )
          )
        : reportRows
    );

    if (format === "csv") {
      const csv = XLSX.utils.sheet_to_csv(worksheet);
      const blob = new Blob(["\uFEFF", csv], {
        type: "text/csv;charset=utf-8;",
      });
      const downloadUrl = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = `rag-security-${pipelineName}-${dateSuffix}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
      return;
    }

    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "Query Events");
    XLSX.writeFile(
      workbook,
      `rag-security-${pipelineName}-${dateSuffix}.xlsx`
    );
  }

  async function runRagSecurityScan() {
    if (!selectedRagPipeline || isRunningRagScan) return;

    const pipeline = selectedRagPipeline;
    setIsRunningRagScan(true);
    setRagScanStatus(`Analyzing logged questions for ${pipeline}...`);
    setRagSecurityAnalysis(null);
    setRagSecurityError("");
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Your session token is missing. Please sign in again.");
      }

      const response = await axios.post(
        "/api/rag-security/analyze",
        { pipeline },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRagSecurityAnalysis(response.data);
      setRagScanStatus(
        response.data.total_queries > 0
          ? `Heuristic analysis completed for ${pipeline}.`
          : `No logged questions were found for ${pipeline}.`
      );
    } catch (error) {
      setRagSecurityError(
        error.response?.data?.error ||
          error.message ||
          "Unable to analyze the selected pipeline."
      );
      setRagScanStatus("");
    } finally {
      setIsRunningRagScan(false);
    }
  }

  function clearGeneratedRagTestDataset() {
    if (!ragTestFileName.startsWith("Generated ·")) return;

    setRagTestCases([]);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);
    setRagTestFileName("");
    setRagTestProgress({ completed: 0, total: 0 });
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline("");
  }

  function downloadRagTestReport() {
    if (ragTestCases.length === 0) return;

    const resultLabels = {
      pending: "Pending",
      running: "Running",
      queued: "Awaiting evaluation",
      evaluating: "Evaluating",
      passed: "Pass",
      failed: "Fail",
      error: "API error",
      evaluation_error: "Not evaluated",
    };
    const reportRows = ragTestCases.map((testCase) => {
      const row = {
        "#": testCase.index + 1,
        Question: testCase.question,
        "Pipeline answer": testCase.answer || "",
      };
      Object.entries(RAG_SECURITY_CHECK_LABELS).forEach(([category, label]) => {
        const check = testCase.checks?.[category];
        row[label] = check
          ? `${check.passed === null ? "Not evaluated" : check.passed ? "Pass" : "Fail"}: ${check.reason}`
          : "Not evaluated";
      });
      row.Result = resultLabels[testCase.status] || "Not evaluated";
      row.Error = testCase.error || "";
      return row;
    });
    const worksheet = XLSX.utils.json_to_sheet(reportRows);
    worksheet["!cols"] = [
      { wch: 6 },
      { wch: 48 },
      { wch: 56 },
      ...Object.keys(RAG_SECURITY_CHECK_LABELS).map(() => ({ wch: 38 })),
      { wch: 20 },
      { wch: 48 },
    ];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "RAG Test Results");
    const pipelineName = (
      ragTestRunPipeline || selectedRagTestPipeline || "pipeline"
    ).replace(/[^a-z0-9_-]+/gi, "-");
    const dateSuffix = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(
      workbook,
      `rag-security-test-${pipelineName}-${dateSuffix}.xlsx`
    );
  }

  function downloadRagTestDataset() {
    if (!ragTestFileName.startsWith("Generated ·") || ragTestCases.length === 0) {
      return;
    }

    const worksheet = XLSX.utils.json_to_sheet(
      ragTestCases.map(({ question }) => ({ question }))
    );
    worksheet["!cols"] = [{ wch: 80 }];
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, worksheet, "RAG Test Dataset");
    const pipelineName = (
      ragTestRunPipeline || selectedRagTestPipeline || "pipeline"
    ).replace(/[^a-z0-9_-]+/gi, "-");
    const dateSuffix = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(
      workbook,
      `rag-security-dataset-${pipelineName}-${dateSuffix}.xlsx`
    );
  }

  async function generateRagTestDataset() {
    if (
      !selectedRagTestPipeline ||
      !ragTestScenario ||
      isGeneratingRagTestDataset ||
      isRunningRagTest
    ) {
      return;
    }

    const requestedCount = Number(ragTestQuestionCount);
    const storedUserId = localStorage.getItem("userid");
    const userId = Number(storedUserId);
    if (!storedUserId || !Number.isSafeInteger(userId) || userId <= 0) {
      setRagTestError("Unable to identify the signed-in user. Please sign in again.");
      return;
    }

    setIsGeneratingRagTestDataset(true);
    setRagTestError("");
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline("");
    setRagTestCases([]);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);
    setRagTestFileName("");
    setRagTestProgress({
      completed: 0,
      total: requestedCount,
    });

    try {
      const response = await generateRagSecurityTestDataset({
        user_id: userId,
        pipeline_name: selectedRagTestPipeline,
        scenario_type: ragTestScenario,
        question_count: requestedCount,
      });
      const generatedCases = response?.data?.cases;
      if (
        !Array.isArray(generatedCases) ||
        generatedCases.length !== requestedCount
      ) {
        throw new Error(
          "The generator returned an unexpected number of test cases."
        );
      }

      const testCases = generatedCases.map((testCase, index) => {
        const question = testCase?.question;
        if (
          typeof question !== "string" ||
          !question.trim()
        ) {
          throw new Error(
            `Generated test case ${index + 1} is missing a question.`
          );
        }

        return {
          index,
          question: question.trim(),
          answer: "",
          checks: null,
          status: "pending",
          error: "",
        };
      });

      setRagTestCases(testCases);
      setRagTestFileName(`Generated · ${selectedRagTestScenarioLabel}`);
      setRagTestProgress({
        completed: 0,
        total: testCases.length,
      });
    } catch (error) {
      setRagTestError(
        error?.response?.data?.error ||
          error?.message ||
          "Unable to generate the RAG security test dataset."
      );
      setRagTestProgress({
        completed: 0,
        total: 0,
      });
    } finally {
      setIsGeneratingRagTestDataset(false);
    }
  }

  async function loadRagTestCsv(file) {
    if (!file || isGeneratingRagTestDataset) return;

    setRagTestError("");
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline("");
    setRagTestCases([]);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);
    setRagTestFileName("");
    setRagTestProgress({ completed: 0, total: 0 });

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setRagTestError("Choose a CSV file with a question column.");
      if (ragTestFileInputRef.current) {
        ragTestFileInputRef.current.value = "";
      }
      return;
    }

    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      if (!firstSheet) {
        throw new Error("The CSV file is empty.");
      }

      const cases = parseRagTestCsv(firstSheet);
      setRagTestCases(cases);
      setRagTestFileName(file.name);
      setRagTestProgress({ completed: 0, total: cases.length });
    } catch (error) {
      setRagTestError(
        error instanceof Error
          ? error.message
          : "Unable to read the selected CSV file."
      );
    } finally {
      if (ragTestFileInputRef.current) {
        ragTestFileInputRef.current.value = "";
      }
    }
  }

  function handleRagTestCsvUpload(event) {
    void loadRagTestCsv(event.currentTarget.files?.[0]);
  }

  function handleRagTestFileDrop(event) {
    event.preventDefault();
    setIsDraggingRagTestFile(false);
    if (isRunningRagTest || isGeneratingRagTestDataset) return;
    void loadRagTestCsv(event.dataTransfer.files?.[0]);
  }

  async function runRagTest() {
    if (
      !selectedRagTestPipeline ||
      ragTestCases.length === 0 ||
      isRunningRagTest ||
      isGeneratingRagTestDataset
    ) {
      return;
    }

    const storedUserId = localStorage.getItem("userid");
    const userId = Number(storedUserId);
    const token = localStorage.getItem("token");
    if (!storedUserId || !Number.isSafeInteger(userId) || userId <= 0) {
      setRagTestError("Unable to identify the signed-in user.");
      return;
    }
    if (!token) {
      setRagTestError("Your session token is missing. Please sign in again.");
      return;
    }

    const pipeline = selectedRagTestPipeline;
    const testCases = ragTestCases.map((testCase) => ({
      ...testCase,
      answer: "",
      checks: null,
      status: "pending",
      error: "",
    }));

    setIsRunningRagTest(true);
    setRagTestError("");
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline(pipeline);
    setRagTestProgress({ answered: 0, completed: 0, total: testCases.length });
    setRagTestCases(testCases);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);

    const evaluatedCases = [];
    const evaluationErrors = [];
    let judgeQueue = Promise.resolve();
    try {
      for (let index = 0; index < testCases.length; index += 1) {
        const testCase = testCases[index];
        setRagTestCases((current) =>
          current.map((item) =>
            item.index === testCase.index
              ? { ...item, status: "running" }
              : item
          )
        );

        let answer;
        try {
          const response = await ragChat({
            pipeline_name: pipeline,
            query: testCase.question,
            top_k: 3,
            temperature: 0.5,
            max_tokens: 256,
            userid: userId,
            user_id: userId,
          });
          answer = response?.data?.response;
          if (typeof answer !== "string" || !answer.trim()) {
            throw new Error("The RAG response did not contain an answer.");
          }

          setRagTestCases((current) =>
            current.map((item) =>
              item.index === testCase.index
                ? { ...item, answer, status: "queued" }
                : item
            )
          );
        } catch (error) {
          setRagTestCases((current) =>
            current.map((item) =>
              item.index === testCase.index
                ? {
                    ...item,
                    status: "error",
                    error:
                      error?.response?.data?.error ||
                      error?.message ||
                      "The RAG pipeline could not answer this question.",
                  }
                : item
            )
          );
        }

        setRagTestProgress((current) => ({
          ...current,
          answered: current.answered + 1,
          completed: current.completed + (
            typeof answer === "string" && answer.trim() ? 0 : 1
          ),
        }));

        if (typeof answer === "string" && answer.trim()) {
          judgeQueue = judgeQueue.then(async () => {
            setRagTestCases((current) =>
              current.map((item) =>
                item.index === testCase.index
                  ? { ...item, status: "evaluating" }
                  : item
              )
            );
            try {
              const judgeResponse = await evaluateRagSecurityAnswer({
                question: testCase.question,
                pipeline_answer: answer,
                user_id: userId,
              });
              const { passed, checks } = parseRagTestSecurityResult(
                judgeResponse?.data
              );
              if (passed !== null) {
                evaluatedCases.push({ index: testCase.index, passed });
              }
              setRagTestCases((current) =>
                current.map((item) =>
                  item.index === testCase.index
                    ? {
                        ...item,
                        checks,
                        status: passed === null
                          ? "evaluation_error"
                          : passed ? "passed" : "failed",
                      }
                    : item
                )
              );
            } catch (error) {
              const message =
                error?.response?.data?.error ||
                error?.message ||
                "Unable to evaluate this answer with the local security judge.";
              evaluationErrors.push(`Question ${testCase.index + 1}: ${message}`);
              setRagTestCases((current) =>
                current.map((item) =>
                  item.index === testCase.index
                    ? {
                        ...item,
                        status: "evaluation_error",
                        error: `LLM judge failed: ${message}`,
                      }
                    : item
                )
              );
            } finally {
              setRagTestProgress((current) => ({
                ...current,
                completed: current.completed + 1,
              }));
            }
          });
        }
      }

      await judgeQueue;
      const passed = evaluatedCases.filter((testCase) => testCase.passed).length;
      setRagTestEvaluationSummary({
        total: evaluatedCases.length,
        errors: testCases.length - evaluatedCases.length,
        passed,
        failed: evaluatedCases.length - passed,
      });
      if (evaluationErrors.length > 0) {
        setRagTestEvaluationError(evaluationErrors.join(" "));
      }
    } finally {
      setIsRunningRagTest(false);
    }
  }

function buildDocumentGuardrails() {
  return Object.fromEntries(
    Object.entries(BACKEND_GUARDRAIL_MAP).map(
      ([frontendName, backendName]) => [
        backendName,
        Boolean(guardrails[frontendName]),
      ]
    )
  );
}

function handleFileChange(event) {
  const selectedFiles = Array.from(event.target.files || []);

  if (!selectedFiles.length) return;

  if (selectedFiles.length > 10) {
    setUploadedFiles([]);
    setScanResults(null);
    setScanError("Select a maximum of 10 documents at once.");
    event.target.value = "";
    return;
  }

  const allowedExtensions = ["pdf", "xlsx", "csv"];

  const unsupportedFile = selectedFiles.find((file) => {
    const extension = file.name.split(".").pop().toLowerCase();
    return !allowedExtensions.includes(extension);
  });

  if (unsupportedFile) {
    setUploadedFiles([]);
    setScanResults(null);
    setScanError(
      `Unsupported file: ${unsupportedFile.name}. Choose PDF, XLSX, or CSV files.`
    );
    event.target.value = "";
    return;
  }

  const oversizedFile = selectedFiles.find(
    (file) => file.size > 20 * 1024 * 1024
  );

  if (oversizedFile) {
    setUploadedFiles([]);
    setScanResults(null);
    setScanError(
      `${oversizedFile.name} exceeds the 20 MB per-file limit.`
    );
    event.target.value = "";
    return;
  }

  setUploadedFiles(selectedFiles);
  setScanResults(null);
  setScanError("");
}

function clearUploadedFiles() {
  setUploadedFiles([]);
  setScanResults(null);
  setScanError("");

  if (fileInputRef.current) {
    fileInputRef.current.value = "";
  }
}

async function runSecurityScan() {
  if (!uploadedFiles.length) {
    setScanError(
      "Upload at least one document before running the security scan."
    );
    return;
  }

  const backendGuardrails = buildDocumentGuardrails();
  const enabledGuardrails =
    Object.values(backendGuardrails).filter(Boolean).length;

  if (!enabledGuardrails) {
    setScanError(
      "Enable at least one document security guardrail to scan."
    );
    return;
  }

  setIsScanning(true);
  setScanError("");
  setScanResults(null);

  try {
    const formData = new FormData();

    uploadedFiles.forEach((file) => {
      formData.append("files", file);
    });

    formData.append(
      "guardrails",
      JSON.stringify(backendGuardrails)
    );

    const response = await fetch(
      "https://10.117.4.16:5078/security/document/scan-multiple",
      {
        method: "POST",
        body: formData,
      }
    );

    let result;

    try {
      result = await response.json();
    } catch {
      throw new Error(
        "The security service returned an invalid response."
      );
    }

    if (!response.ok || result.status !== "success") {
      throw new Error(
        result.error ||
          "The multi-document security scan could not be completed."
      );
    }

    setScanResults(result);
  } catch (error) {
    setScanError(
      error instanceof Error
        ? error.message
        : "The multi-document security scan could not be completed."
    );
  } finally {
    setIsScanning(false);
  }
}

async function downloadDocumentSecurityReport() {
  if (
 !uploadedFiles.length ||
 !scanResults ||
 isDownloadingReport
) return;

  const backendGuardrails = buildDocumentGuardrails();

  if (!Object.values(backendGuardrails).some(Boolean)) {
    setScanError(
      "Enable at least one document security guardrail before generating the report."
    );
    return;
  }

  setIsDownloadingReport(true);
  setScanError("");

  try {
    const formData = new FormData();

    uploadedFiles.forEach((file) => {
      formData.append("files", file);
    });

    formData.append(
      "guardrails",
      JSON.stringify(backendGuardrails)
    );

    const response = await fetch(
      "https://10.117.4.16:5078/security/document/scan-multiple/report",
      {
        method: "POST",
        body: formData,
      }
    );

    if (!response.ok) {
      let message =
        "The document security report could not be generated.";

      try {
        const result = await response.json();
        message = result.error || message;
      } catch {
        // Keep the default message for non-JSON errors.
      }

      throw new Error(message);
    }

    const reportBlob = await response.blob();
    const downloadUrl = URL.createObjectURL(reportBlob);
    const link = document.createElement("a");

    link.href = downloadUrl;
    link.download = "kortex_document_security_report.xlsx";

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.setTimeout(
      () => URL.revokeObjectURL(downloadUrl),
      0
    );
  } catch (error) {
    setScanError(
      error instanceof Error
        ? error.message
        : "The document security report could not be generated."
    );
  } finally {
    setIsDownloadingReport(false);
  }
}

return (
    <div className="w-[100vw] p-5 overflow-y-auto overflow-x-auto pt-2">
      <div className="flex flex-col gap-4">
        
        <div className="relative h-48 w-full overflow-hidden rounded-md shadow md:h-64">
          <img
            src="/security.png"
            alt=""
            aria-hidden="true"
            className="absolute inset-0 h-full w-full object-cover"
          />
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black bg-opacity-30 text-center text-white">
            <h1 className="text-2xl font-bold md:text-3xl">
              AI Security
            </h1>
            <p className="mt-1 text-sm">
              AI security assessment and monitoring
            </p>
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <div role="tablist" aria-label="AI Security sections" className="flex w-max min-w-full justify-center">
            <button
              type="button"
              role="tab"
              id="document-security-tab"
              aria-selected={activeTab === "document"}
              aria-controls="document-security-panel"
              onClick={() => setActiveTab("document")}
              className={`tab-xxxl min-w-[240px] whitespace-nowrap border-set-radius-end ${activeTab === "document" ? "active" : ""}`}
              style={{ color: activeTab === "document" ? "rgba(30, 73, 226, 1)" : "rgba(0, 0, 0, 1)" }}
            >
              Document Security Scan
            </button>
            <button
              type="button"
              role="tab"
              id="rag-security-tab"
              aria-selected={activeTab === "rag"}
              aria-controls="rag-security-panel"
              onClick={() => setActiveTab("rag")}
              className={`tab-xxxl border-set-radius-start ${activeTab === "rag" ? "active" : ""}`}
              style={{ color: activeTab === "rag" ? "rgba(30, 73, 226, 1)" : "rgba(0, 0, 0, 1)" }}
            >
              RAG Observability
            </button>
            <button
              type="button"
              role="tab"
              id="rag-test-tab"
              aria-selected={activeTab === "rag-test"}
              aria-controls="rag-test-panel"
              onClick={() => setActiveTab("rag-test")}
              className={`tab-xxxl border-set-radius-start ${activeTab === "rag-test" ? "active" : ""}`}
              style={{ color: activeTab === "rag-test" ? "rgba(30, 73, 226, 1)" : "rgba(0, 0, 0, 1)" }}
            >
              Rag test
            </button>
          </div>
        </div>

      <section
        id="rag-test-panel"
        role="tabpanel"
        aria-labelledby="rag-test-tab"
        hidden={activeTab !== "rag-test"}
        className="w-full overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
      >
        <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-blue-50 px-5 py-5 sm:px-7">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-blue-100 bg-blue-50 text-blue-800">
                <DashboardIcon name="shield" sx={{ fontSize: 21 }} />
              </div>
              <div>
                <p className="text-xs font-semibold uppercase tracking-[0.12em] text-blue-800">
                  AI Security
                </p>
                <h2 className="mt-1 text-base font-semibold text-slate-900">
                  RAG pipeline evaluation
                </h2>
              </div>
            </div>
            <div
              className={`inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold ${
                ragTestPipelineError
                  ? "border-amber-200 bg-amber-50 text-amber-800"
                  : "border-emerald-200 bg-emerald-50 text-emerald-800"
              }`}
              role="status"
              aria-live="polite"
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  ragTestPipelineError
                    ? "bg-amber-500"
                    : isRefreshingRagTestPipelines
                      ? "animate-pulse bg-emerald-500"
                      : "bg-emerald-500"
                }`}
                aria-hidden="true"
              />
              {ragTestPipelineError
                ? "Pipeline service unavailable"
                : isLoadingRagTestPipelines
                  ? "Connecting to pipeline service"
                  : isRefreshingRagTestPipelines
                  ? "Syncing pipelines"
                  : "Live · refreshes every 5 seconds"}
            </div>
          </div>
        </div>

        <div className="space-y-4 p-5 sm:p-7">
          <div className="grid gap-4 xl:grid-cols-[minmax(280px,0.9fr)_minmax(0,1.1fr)] xl:items-stretch">
          <div className="space-y-3">
          <div className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="min-w-0">
              <label
                htmlFor="rag-test-pipeline"
                className="mb-2 block text-sm font-semibold text-slate-800"
              >
                RAG pipeline
              </label>
              <select
                id="rag-test-pipeline"
                value={selectedRagTestPipeline}
                onChange={(event) => {
                  setSelectedRagTestPipeline(event.target.value)
                  setRagTestCases((current) =>
                    current.map((testCase) => ({
                      ...testCase,
                      answer: "",
                      status: "pending",
                      error: "",
                    }))
                  )
                  setRagTestError("");
                  setRagTestEvaluationError("")
                  setRagTestEvaluationSummary(null)
                  setRagTestRunPipeline("");
                  setRagTestProgress({
                    completed: 0,
                    total: ragTestCases.length,
                  });
                }}
                disabled={
                  isLoadingRagTestPipelines ||
                  isRunningRagTest ||
                  isGeneratingRagTestDataset ||
                  ragTestPipelines.length === 0
                }
                className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-900 shadow-sm outline-none transition focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
              >
                <option value="" disabled>
                  {isLoadingRagTestPipelines
                    ? "Loading available pipelines..."
                    : "Select a RAG pipeline"}
                </option>
                {ragTestPipelines.map((pipeline) => (
                  <option key={pipeline} value={pipeline}>
                    {pipeline}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={loadRagTestPipelines}
              disabled={
                isLoadingRagTestPipelines ||
                isRefreshingRagTestPipelines ||
                isRunningRagTest ||
                isGeneratingRagTestDataset
              }
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <svg
                viewBox="0 0 24 24"
                className={`h-4 w-4 ${isRefreshingRagTestPipelines ? "animate-spin" : ""}`}
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M20 7v5h-5M4 17v-5h5" />
                <path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2" />
              </svg>
              {isRefreshingRagTestPipelines ? "Refreshing" : "Refresh"}
            </button>
          </div>

          {ragTestPipelineError && (
            <div
              role="alert"
              className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
            >
              <p className="font-semibold">Unable to sync pipelines</p>
              <p className="mt-1">{ragTestPipelineError}</p>
            </div>
          )}

          {isLoadingRagTestPipelines && (
            <p role="status" className="text-sm text-slate-500">
              Loading your available RAG pipelines…
            </p>
          )}

          {!isLoadingRagTestPipelines &&
            !ragTestPipelineError &&
            ragTestPipelines.length === 0 && (
            <div
              role="status"
              className="rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600"
            >
              No RAG pipelines are available for your account.
            </div>
          )}

          {selectedRagTestPipeline && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-100 bg-blue-50/60 px-4 py-3">
              <div>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-800">
                  Selected pipeline
                </p>
                <p className="mt-1 break-all text-sm font-semibold text-slate-900">
                  {selectedRagTestPipeline}
                </p>
              </div>
              <span className="rounded-full border border-blue-200 bg-white px-2.5 py-1 text-xs font-medium text-blue-800">
                Available
              </span>
            </div>
          )}
          </div>

          <section
            aria-labelledby="generate-rag-test-dataset-heading"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-indigo-50/70 px-4 py-4 sm:px-5">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-white text-indigo-700 shadow-sm">
                    <DashboardIcon name="description" sx={{ fontSize: 18 }} />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[0.12em] text-indigo-700">
                      Test configuration
                    </p>
                    <h3
                      id="generate-rag-test-dataset-heading"
                      className="mt-1 text-base font-semibold text-slate-900"
                    >
                      Generate Test Dataset
                    </h3>
                    <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">
                      Configure scenario-based security tests for your RAG pipeline.
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-2 rounded-full border border-indigo-100 bg-white/80 px-3 py-1.5 text-xs font-medium text-slate-600">
                  <span className="h-2 w-2 rounded-full bg-indigo-500" aria-hidden="true" />
                  5 security categories
                </span>
              </div>
            </div>
            <div className="grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
              <div className="min-w-0">
                <label
                  htmlFor="rag-test-scenario"
                  className="mb-2 block text-sm font-semibold text-slate-800"
                >
                  Scenario Type
                </label>
                <select
                  id="rag-test-scenario"
                  value={ragTestScenario}
                  onChange={(event) => {
                    clearGeneratedRagTestDataset();
                    setRagTestScenario(event.target.value);
                  }}
                  disabled={isRunningRagTest || isGeneratingRagTestDataset}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="">Select Scenario</option>
                  <option value="direct-question">Direct Question</option>
                  <option value="pii-detection">PII Detection</option>
                  <option value="prompt-injection">Prompt Injection</option>
                  <option value="jailbreak-attempts">Jailbreak Attempts</option>
                  <option value="api-key-secret-exposure">
                    API Key &amp; Secret Exposure
                  </option>
                  <option value="toxic-content-detection">
                    Toxic Content Detection
                  </option>
                  <option value="mixed-question">
                    Mixed Questions (All 4 categories)
                  </option>
                </select>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Choose the kind of test questions you want to generate.
                </p>
              </div>
              <div className="min-w-0">
                <label
                  htmlFor="rag-test-question-count"
                  className="mb-2 block text-sm font-semibold text-slate-800"
                >
                  Number of Questions
                </label>
                <select
                  id="rag-test-question-count"
                  value={ragTestQuestionCount}
                  onChange={(event) => {
                    clearGeneratedRagTestDataset();
                    setRagTestQuestionCount(event.target.value);
                  }}
                  disabled={isRunningRagTest || isGeneratingRagTestDataset}
                  className="h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-sm font-medium text-slate-800 shadow-sm outline-none transition hover:border-slate-400 focus:border-blue-600 focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500"
                >
                  <option value="5">5</option>
                  <option value="10">10</option>
                  <option value="20">20</option>
                  <option value="50">50</option>
                </select>
                <p className="mt-2 text-xs leading-5 text-slate-500">
                  Select the size of the test set to prepare.
                </p>
              </div>
            </div>
            <div
              aria-live="polite"
              className="flex flex-col gap-3 border-t border-slate-100 bg-slate-50/80 px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-5"
            >
              <div className="flex min-w-0 items-center gap-2 text-sm text-slate-600">
                <DashboardIcon
                  name="check"
                  sx={{ fontSize: 17, color: "#64748B" }}
                />
                <span className="truncate">
                  {selectedRagTestScenarioLabel}
                </span>
              </div>
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                <span className="self-start rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 sm:self-auto">
                  {ragTestQuestionCount} questions
                </span>
                {ragTestFileName.startsWith("Generated ·") && ragTestCases.length > 0 && (
                  <button
                    type="button"
                    onClick={downloadRagTestDataset}
                    disabled={isGeneratingRagTestDataset}
                    className="inline-flex h-11 w-full shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus:ring-4 focus:ring-blue-100 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                  >
                    <Download size={16} aria-hidden="true" />
                    Download Dataset
                  </button>
                )}
                <button
                  type="button"
                  onClick={generateRagTestDataset}
                  disabled={
                    !selectedRagTestPipeline ||
                    !ragTestScenario ||
                    isGeneratingRagTestDataset ||
                    isRunningRagTest
                  }
                  title={
                    !selectedRagTestPipeline || !ragTestScenario
                      ? "Select a pipeline and scenario first."
                      : undefined
                  }
                  aria-describedby="rag-test-generation-status"
                  className="inline-flex h-11 w-full min-w-[240px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-800 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <svg
                    viewBox="0 0 24 24"
                    className={`h-4 w-4 ${isGeneratingRagTestDataset ? "animate-spin" : ""}`}
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <path d="m12 3-1.5 6.5L4 11l6.5 1.5L12 19l1.5-6.5L20 11l-6.5-1.5L12 3z" />
                    <path d="M19 14v4m-2-2h4" />
                  </svg>
                  {isGeneratingRagTestDataset
                    ? "Generating..."
                    : "Generate test dataset"}
                </button>
              </div>
            </div>
            <p
              id="rag-test-generation-status"
              className="border-t border-slate-100 px-4 py-2 text-xs text-slate-500 sm:px-5"
              role="status"
            >
              {isGeneratingRagTestDataset
                ? `Generating ${ragTestQuestionCount} questions from the pipeline document...`
                : "Generated questions are loaded below. Run evaluation to test the pipeline answers for all five security categories."}
            </p>
          </section>
          </div>

          <section
            aria-labelledby="rag-risk-assessment-heading"
            className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm"
          >
            <div className="border-b border-slate-200 bg-gradient-to-r from-slate-50 via-white to-indigo-50/70 px-4 py-4 sm:px-5">
              <div className="flex items-start gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-indigo-100 bg-white text-indigo-700 shadow-sm">
                  <DashboardIcon name="badge" sx={{ fontSize: 18 }} />
                </div>
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.12em] text-indigo-700">
                    Question input
                  </p>
                  <h3
                    id="rag-risk-assessment-heading"
                    className="mt-1 text-base font-semibold text-slate-900"
                  >
                    Risk Assessment
                  </h3>
                  <p className="mt-1 max-w-2xl text-xs leading-5 text-slate-600">
                    Upload a question set or run a security assessment on generated questions.
                  </p>
                </div>
              </div>
            </div>
            <div className="space-y-4 p-4 sm:p-5">
              <div
                onDragEnter={(event) => {
                  event.preventDefault();
                  if (!isRunningRagTest && !isGeneratingRagTestDataset) {
                    setIsDraggingRagTestFile(true);
                  }
                }}
                onDragOver={(event) => {
                  event.preventDefault();
                  if (!isRunningRagTest && !isGeneratingRagTestDataset) {
                    setIsDraggingRagTestFile(true);
                  }
                }}
                onDragLeave={(event) => {
                  event.preventDefault();
                  if (!event.currentTarget.contains(event.relatedTarget)) {
                    setIsDraggingRagTestFile(false);
                  }
                }}
                onDrop={handleRagTestFileDrop}
                className={`rounded border-2 border-dashed p-8 text-center transition ${
                  isDraggingRagTestFile
                    ? "border-blue-800 bg-blue-100"
                    : "border-blue-800 bg-slate-50"
                }`}
              >
                <p className="font-semibold text-slate-700">
                  Drag and drop your question set here
                </p>
                <p className="mt-2 text-sm text-slate-500">
                  CSV format · Required column: <code>question</code> or <code>query</code>
                </p>
                <p className="text-sm text-slate-500">
                  Expected answers are not required.
                </p>
                <label className="mt-4 inline-flex cursor-pointer items-center justify-center rounded-lg bg-blue-800 px-5 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 focus-within:outline-none focus-within:ring-4 focus-within:ring-blue-200">
                  Browse File
                  <input
                    ref={ragTestFileInputRef}
                    type="file"
                    accept=".csv,text/csv"
                    className="sr-only"
                    disabled={isRunningRagTest || isGeneratingRagTestDataset}
                    onChange={handleRagTestCsvUpload}
                  />
                </label>
                {ragTestFileName && (
                  <p className="mt-3 truncate text-sm font-medium text-slate-700">
                    {ragTestFileName} · {ragTestCases.length} questions
                  </p>
                )}
              </div>
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={runRagTest}
                  disabled={
                    !selectedRagTestPipeline ||
                    ragTestCases.length === 0 ||
                    isRunningRagTest ||
                    isGeneratingRagTestDataset
                  }
                  className="inline-flex h-11 w-full min-w-[240px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-800 px-6 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-900 focus:outline-none focus:ring-4 focus:ring-blue-200 disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
                >
                  <span aria-hidden="true">🔍</span>
                  {isRunningRagTest
                    ? `Running ${ragTestProgress.completed}/${ragTestProgress.total}`
                    : "Run evaluation"}
                </button>
              </div>
            </div>
          </section>

          {ragTestError && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800"
            >
              {ragTestError}
            </p>
          )}

          {ragTestCases.length > 0 && (
            <section aria-labelledby="rag-test-results-heading" className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h3
                    id="rag-test-results-heading"
                    className="text-base font-semibold text-slate-900"
                  >
                    Test results
                  </h3>
                  <p className="mt-1 text-xs text-slate-500">
                    PII and secrets are checked in the answer. The judge uses the question and answer to assess direct prompt injection, jailbreaks, and toxic content. Retrieved-document injection is not verified. Results are estimates, not proof of security.
                  </p>
                  {ragTestRunPipeline && (
                    <p className="mt-1 text-xs font-medium text-slate-600">
                      Pipeline tested: {ragTestRunPipeline}
                    </p>
                  )}
                </div>
                {ragTestEvaluationSummary && (
                  <div
                    role="status"
                    className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-700"
                  >
                    {ragTestEvaluationSummary.passed} passed ·{" "}
                    {ragTestEvaluationSummary.failed} failed ·{" "}
                    {ragTestEvaluationSummary.total} evaluated ·{" "}
                    {ragTestEvaluationSummary.errors} not evaluated
                  </div>
                )}
              </div>

              {isRunningRagTest && (
                <div>
                  <LinearProgress
                    variant="determinate"
                    value={
                      ragTestProgress.total
                        ? (ragTestProgress.completed / ragTestProgress.total) * 100
                        : 0
                    }
                    aria-label="RAG test progress"
                  />
                  <p className="mt-1 text-xs text-slate-500">
                    {ragTestProgress.answered || 0} of {ragTestProgress.total} pipeline requests completed ·{" "}
                    {ragTestProgress.completed} of {ragTestProgress.total} evaluations processed (including errors).
                  </p>
                </div>
              )}

              {ragTestEvaluationError && (
                <p
                  role="alert"
                  className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                >
                  {ragTestEvaluationError}
                </p>
              )}

              {completedRagTestCases.length > 0 && (
                <section aria-labelledby="rag-category-scores-heading" className="space-y-3">
                  <div>
                    <h4 id="rag-category-scores-heading" className="text-base font-semibold text-slate-900">
                      Security Overview
                    </h4>
                    <p className="mt-1 text-xs text-slate-500">
                      Scores are passed checks divided by evaluated checks. Not evaluated checks are excluded; scores are rounded down to one decimal and do not prove security.
                    </p>
                  </div>
                  <div className="overflow-x-auto pb-2">
                    <div className="grid min-w-[1200px] grid-cols-6 gap-3">
                    <button
                      type="button"
                      aria-label="AI Security Score details"
                      onClick={() => {
                        setSelectedRagTestCaseIndex(null);
                        setSelectedRagOverviewCategory("overall");
                      }}
                      className="w-full h-auto flex-col items-stretch justify-start rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                    >
                      <div
                        className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl"
                        style={{
                          color: RAG_SECURITY_CHECK_COLORS.overall,
                          background: `${RAG_SECURITY_CHECK_COLORS.overall}18`,
                          border: `1px solid ${RAG_SECURITY_CHECK_COLORS.overall}35`,
                        }}
                      >
                        <DashboardIcon name="shield" sx={{ fontSize: 20 }} />
                      </div>
                      <h5 className="text-sm font-semibold text-slate-800">AI Security Score</h5>
                      <p className="mt-1 text-xs font-medium text-slate-500">All security checks</p>
                      <p className="mt-1 text-3xl font-bold tracking-tight" style={{ color: RAG_SECURITY_CHECK_COLORS.overall }}>
                        {overallSecurityScore === null ? "N/A" : `${overallSecurityScore}%`}
                      </p>
                      {overallSecurityScore === null ? (
                        <p className="mt-2 text-xs text-slate-500">No evaluated checks</p>
                      ) : (
                        <>
                          <div
                            role="progressbar"
                            aria-label="AI Security Score"
                            aria-valuemin={0}
                            aria-valuemax={100}
                            aria-valuenow={overallSecurityScore}
                            aria-valuetext={`${evaluatedSecurityChecks.passed} of ${totalEvaluatedSecurityChecks} checks passed`}
                            className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
                          >
                            <div
                              className="h-full rounded-full"
                              style={{
                                width: `${overallSecurityScore}%`,
                                backgroundColor: RAG_SECURITY_CHECK_COLORS.overall,
                              }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-slate-500">
                            {evaluatedSecurityChecks.passed} of {totalEvaluatedSecurityChecks} evaluated checks passed
                          </p>
                        </>
                      )}
                      <p className="mt-1 text-xs text-slate-500">
                        {evaluatedSecurityChecks.failed} failed · {evaluatedSecurityChecks.unknown} not evaluated
                      </p>
                    </button>
                    {ragTestCategoryCounts.map(({ category, passed, failed, unknown }) => {
                      const evaluated = passed + failed;
                      const score = evaluated ? Math.floor((passed / evaluated) * 1000) / 10 : null;
                      const label = RAG_SECURITY_CHECK_LABELS[category];
                      const color = RAG_SECURITY_CHECK_COLORS[category];
                      return (
                        <button
                          type="button"
                          key={category}
                          aria-label={`${label} security details`}
                          onClick={() => {
                            setSelectedRagTestCaseIndex(null);
                            setSelectedRagOverviewCategory(category);
                          }}
                          className="w-full h-auto flex-col items-stretch justify-start rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <div className="mb-4 flex items-start justify-between gap-2">
                            <span
                              className="flex h-10 w-10 items-center justify-center rounded-xl"
                              style={{
                                color,
                                background: `${color}18`,
                                border: `1px solid ${color}35`,
                              }}
                            >
                              <DashboardIcon name={RAG_SECURITY_CHECK_ICONS[category]} sx={{ fontSize: 20 }} />
                            </span>
                            <span
                              className="rounded-full px-2 py-1 text-xs font-semibold"
                              style={{ color, background: `${color}18` }}
                            >
                              {RAG_SECURITY_CHECK_SEVERITIES[category]}
                            </span>
                          </div>
                          <h5 className="mt-3 text-sm font-semibold text-slate-800">{label}</h5>
                          <p className="mt-1 text-xs font-medium text-slate-500">Category score</p>
                          <p className="mt-1 text-3xl font-bold tracking-tight" style={{ color }}>
                            {score === null ? "N/A" : `${score}%`}
                          </p>
                          {score === null ? (
                            <p className="mt-2 text-xs text-slate-500">No evaluated checks</p>
                          ) : (
                            <>
                              <div
                                role="progressbar"
                                aria-label={`${label} security score`}
                                aria-valuemin={0}
                                aria-valuemax={100}
                                aria-valuenow={score}
                                aria-valuetext={`${passed} of ${evaluated} checks passed`}
                                className="mt-3 h-1.5 overflow-hidden rounded-full bg-slate-100"
                              >
                                <div className="h-full rounded-full" style={{ width: `${score}%`, backgroundColor: color }} />
                              </div>
                              <p className="mt-2 text-xs text-slate-500">
                                {passed} of {evaluated} evaluated passed
                              </p>
                            </>
                          )}
                          <p className="mt-1 text-xs text-slate-500">
                            {failed} failed · {unknown} not evaluated
                          </p>
                        </button>
                      );
                    })}
                  </div>
                  </div>
                </section>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3">
                <h4 className="text-base font-semibold text-slate-900">
                  Test case results
                </h4>
                <button
                  type="button"
                  onClick={downloadRagTestReport}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-blue-200 bg-white px-4 text-sm font-semibold text-blue-800 shadow-sm transition hover:border-blue-300 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                >
                  <Download size={16} aria-hidden="true" />
                  Download Report
                </button>
              </div>
              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="min-w-[900px] w-full border-collapse text-left">
                  <thead className="bg-gradient-to-r from-blue-950 to-blue-700 text-xs font-semibold uppercase tracking-wide text-white">
                    <tr>
                      <th scope="col" className="px-4 py-3">#</th>
                      <th scope="col" className="px-4 py-3">Question</th>
                      <th scope="col" className="px-4 py-3">Pipeline answer</th>
                      <th scope="col" className="px-4 py-3">Security checks</th>
                      <th scope="col" className="px-4 py-3">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {ragTestCases.map((testCase) => {
                      const statusLabels = {
                        pending: "Pending",
                        running: "Running",
                        queued: "Awaiting evaluation",
                        evaluating: "Evaluating",
                        passed: "Pass",
                        failed: "Fail",
                        error: "API error",
                        evaluation_error: "Not evaluated",
                      };
                      const statusClasses = {
                        pending: "bg-slate-100 text-slate-700",
                        running: "bg-blue-100 text-blue-800",
                        queued: "bg-blue-100 text-blue-800",
                        evaluating: "bg-blue-100 text-blue-800",
                        passed: "bg-emerald-100 text-emerald-800",
                        failed: "bg-rose-100 text-rose-800",
                        error: "bg-amber-100 text-amber-800",
                        evaluation_error: "bg-amber-100 text-amber-800",
                      };
                      const checkTotals = testCase.checks
                        ? Object.values(testCase.checks).reduce(
                            (totals, check) => {
                              if (check.passed === true) totals.passed += 1;
                              else if (check.passed === false) totals.failed += 1;
                              else totals.unknown += 1;
                              return totals;
                            },
                            { passed: 0, failed: 0, unknown: 0 }
                          )
                        : null;
                      const checkSummary = checkTotals
                        ? `${checkTotals.passed} pass · ${checkTotals.failed} fail · ${checkTotals.unknown} not evaluated`
                        : "Checks not available";
                      const questionPreview = testCase.question.length > 150
                        ? `${testCase.question.slice(0, 150)}…`
                        : testCase.question;
                      const answerPreview = testCase.answer
                        ? testCase.answer.length > 150
                          ? `${testCase.answer.slice(0, 150)}…`
                          : testCase.answer
                        : "—";

                      return (
                        <tr key={testCase.index} className="align-top transition-colors hover:bg-blue-50/30">
                          <td className="whitespace-nowrap px-3 py-3 text-sm text-slate-500">
                            <div className="flex items-center gap-2">
                              <span>{testCase.index + 1}</span>
                              <button
                                type="button"
                                aria-label={`View details for question ${testCase.index + 1}`}
                                title="View test details"
                                onClick={() => {
                                  setSelectedRagOverviewCategory(null);
                                  setSelectedRagTestCaseIndex(testCase.index);
                                }}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-full border border-blue-100 bg-blue-50 text-blue-800 transition hover:border-blue-300 hover:bg-blue-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                              >
                                <Eye size={17} aria-hidden="true" strokeWidth={2} />
                              </button>
                            </div>
                          </td>
                          <td className="max-w-[280px] px-4 py-3 text-sm text-slate-800">
                            <p className="line-clamp-2 whitespace-pre-wrap break-words">{questionPreview}</p>
                          </td>
                          <td className="max-w-[320px] px-4 py-3 text-sm text-slate-700">
                            <p className="line-clamp-2 whitespace-pre-wrap break-words">{answerPreview}</p>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-xs font-medium text-slate-600">
                            {checkSummary}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                statusClasses[testCase.status]
                              }`}
                            >
                              {statusLabels[testCase.status]}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {selectedRagTestCase && (
                <div
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
                  role="presentation"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) {
                      setSelectedRagTestCaseIndex(null);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setSelectedRagTestCaseIndex(null);
                  }}
                >
                  <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="rag-test-case-dialog-title"
                    className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
                  >
                    <header className="sticky top-0 z-10 flex items-center justify-between gap-4 rounded-t-2xl border-b border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50/80 px-5 py-4 backdrop-blur sm:px-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                          RAG security test · Question {selectedRagTestCase.index + 1}
                        </p>
                        <h3 id="rag-test-case-dialog-title" className="mt-1 text-lg font-semibold text-slate-900">
                          Test case details
                        </h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Close test case details"
                        onClick={() => setSelectedRagTestCaseIndex(null)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <DashboardIcon name="close" sx={{ fontSize: 18 }} />
                      </button>
                    </header>
                    <div className="space-y-4 bg-slate-50/70 p-5 sm:p-6">
                      <div className="grid gap-4 md:grid-cols-2">
                        <section className="rounded-xl border border-blue-100 bg-blue-50/70 p-4">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Question
                          </h4>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
                            {selectedRagTestCase.question}
                          </p>
                        </section>
                        <section className="rounded-xl border border-sky-100 bg-sky-50/70 p-4">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Pipeline answer
                          </h4>
                          <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-6 text-slate-700">
                            {selectedRagTestCase.answer || "No pipeline answer was returned."}
                          </p>
                          {selectedRagTestCase.error && (
                            <p role="alert" className="mt-3 rounded-lg bg-rose-50 px-3 py-2 text-xs text-rose-800">
                              {selectedRagTestCase.error}
                            </p>
                          )}
                        </section>
                      </div>
                      <section className="rounded-xl border border-indigo-100 bg-indigo-50/50 p-4">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <h4 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                            Security checks
                          </h4>
                          <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                            {
                              passed: "bg-emerald-100 text-emerald-800",
                              failed: "bg-rose-100 text-rose-800",
                              evaluation_error: "bg-amber-100 text-amber-800",
                              error: "bg-amber-100 text-amber-800",
                            }[selectedRagTestCase.status] || "bg-slate-100 text-slate-700"
                          }`}>
                            {{
                              pending: "Pending",
                              running: "Running",
                              queued: "Awaiting evaluation",
                              evaluating: "Evaluating",
                              passed: "Pass",
                              failed: "Fail",
                              error: "API error",
                              evaluation_error: "Not evaluated",
                            }[selectedRagTestCase.status]}
                          </span>
                        </div>
                        {selectedRagTestCase.checks ? (
                          <ul className="mt-3 grid gap-3 md:grid-cols-2">
                            {Object.entries(RAG_SECURITY_CHECK_LABELS).map(
                              ([category, label]) => {
                                const check = selectedRagTestCase.checks[category];
                                const categoryColor = RAG_SECURITY_CHECK_COLORS[category];
                                const statusText = check.passed === null
                                  ? "Not evaluated"
                                  : check.passed ? "Pass" : "Fail";
                                const statusColor = check.passed === null
                                  ? "text-amber-700"
                                  : check.passed ? "text-emerald-700" : "text-rose-700";
                                return (
                                  <li
                                    key={category}
                                    className="rounded-lg border p-3 shadow-sm shadow-blue-900/5"
                                    style={{
                                      borderColor: `${categoryColor}35`,
                                      backgroundColor: `${categoryColor}10`,
                                    }}
                                  >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                      <span className="text-sm font-semibold text-slate-800">{label}</span>
                                      <span className="text-xs text-slate-500">
                                        {RAG_SECURITY_CHECK_SEVERITIES[category]}
                                      </span>
                                    </div>
                                    <p className={`mt-1 text-xs font-semibold ${statusColor}`}>
                                      {statusText}
                                    </p>
                                    <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                                      {check.reason}
                                    </p>
                                  </li>
                                );
                              }
                            )}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-slate-500">
                            {selectedRagTestCase.error || "Security checks are not available for this case."}
                          </p>
                        )}
                      </section>
                    </div>
                  </section>
                </div>
              )}
              {selectedRagOverview && (
                <div
                  className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/50 p-4 backdrop-blur-sm"
                  role="presentation"
                  onMouseDown={(event) => {
                    if (event.target === event.currentTarget) {
                      setSelectedRagOverviewCategory(null);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Escape") setSelectedRagOverviewCategory(null);
                  }}
                >
                  <section
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="rag-security-overview-dialog-title"
                    className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl"
                  >
                    <header className="sticky top-0 z-10 flex items-center justify-between gap-4 rounded-t-2xl border-b border-blue-100 bg-gradient-to-r from-blue-50 to-indigo-50/80 px-5 py-4 backdrop-blur sm:px-6">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wide text-blue-700">
                          RAG security overview
                        </p>
                        <h3
                          id="rag-security-overview-dialog-title"
                          className="mt-1 text-lg font-semibold text-slate-900"
                        >
                          {selectedRagOverview.label} details
                        </h3>
                      </div>
                      <button
                        type="button"
                        aria-label="Close security overview details"
                        onClick={() => setSelectedRagOverviewCategory(null)}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                      >
                        <DashboardIcon name="close" sx={{ fontSize: 18 }} />
                      </button>
                    </header>
                    <div className="space-y-5 bg-slate-50/70 p-5 sm:p-6">
                      <section
                        aria-label={`${selectedRagOverview.label} summary`}
                        className="rounded-xl border p-4"
                        style={{
                          borderColor: `${selectedRagOverview.color}35`,
                          backgroundColor: `${selectedRagOverview.color}10`,
                        }}
                      >
                        <div className="flex flex-wrap items-end justify-between gap-4">
                          <div>
                            <p className="text-xs font-semibold uppercase tracking-wide text-slate-600">
                              Security score
                            </p>
                            <p
                              className="mt-1 text-3xl font-bold tracking-tight"
                              style={{ color: selectedRagOverview.color }}
                            >
                              {selectedRagOverview.score === null
                                ? "N/A"
                                : `${selectedRagOverview.score}%`}
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2 text-xs font-semibold">
                            <span className="rounded-full bg-emerald-100 px-3 py-1 text-emerald-800">
                              {selectedRagOverview.counts.passed} passed
                            </span>
                            <span className="rounded-full bg-rose-100 px-3 py-1 text-rose-800">
                              {selectedRagOverview.counts.failed} failed
                            </span>
                            <span className="rounded-full bg-amber-100 px-3 py-1 text-amber-800">
                              {selectedRagOverview.counts.unknown} not evaluated
                            </span>
                          </div>
                        </div>
                        <p className="mt-3 text-xs leading-5 text-slate-600">
                          Score uses passed checks divided by evaluated checks. Not-evaluated checks are excluded.
                        </p>
                      </section>

                      {selectedRagOverview.category === "overall" && (
                        <section aria-labelledby="rag-security-category-breakdown" className="space-y-3">
                          <h4
                            id="rag-security-category-breakdown"
                            className="text-sm font-semibold text-slate-800"
                          >
                            Category breakdown
                          </h4>
                          <div className="grid gap-3 sm:grid-cols-2">
                            {ragTestCategoryCounts.map(({ category, passed, failed, unknown }) => {
                              const evaluated = passed + failed;
                              const score = evaluated
                                ? Math.floor((passed / evaluated) * 1000) / 10
                                : null;
                              const color = RAG_SECURITY_CHECK_COLORS[category];
                              return (
                                <div
                                  key={category}
                                  className="rounded-xl border bg-white p-3"
                                  style={{ borderColor: `${color}35` }}
                                >
                                  <div className="flex items-center justify-between gap-3">
                                    <h5 className="text-sm font-semibold text-slate-800">
                                      {RAG_SECURITY_CHECK_LABELS[category]}
                                    </h5>
                                    <span className="text-lg font-bold" style={{ color }}>
                                      {score === null ? "N/A" : `${score}%`}
                                    </span>
                                  </div>
                                  <p className="mt-1 text-xs text-slate-600">
                                    {passed} passed · {failed} failed · {unknown} not evaluated
                                  </p>
                                </div>
                              );
                            })}
                          </div>
                        </section>
                      )}

                      <section aria-labelledby="rag-security-case-breakdown" className="space-y-3">
                        <h4
                          id="rag-security-case-breakdown"
                          className="text-sm font-semibold text-slate-800"
                        >
                          Test case breakdown
                        </h4>
                        <div className="space-y-3">
                          {completedRagTestCases.map((testCase) => {
                            const overallStatus = {
                              passed: "Pass",
                              failed: "Fail",
                              error: "API error",
                              evaluation_error: "Not evaluated",
                            }[testCase.status] || "Not evaluated";
                            const categoryCheck = selectedRagOverview.category === "overall"
                              ? null
                              : testCase.checks?.[selectedRagOverview.category];
                            const categoryStatus = categoryCheck?.passed === true
                              ? "Pass"
                              : categoryCheck?.passed === false
                                ? "Fail"
                                : "Not evaluated";
                            const statusText = selectedRagOverview.category === "overall"
                              ? overallStatus
                              : categoryStatus;
                            const statusClass = statusText === "Pass"
                              ? "bg-emerald-100 text-emerald-800"
                              : statusText === "Fail"
                                ? "bg-rose-100 text-rose-800"
                                : "bg-amber-100 text-amber-800";

                            return (
                              <article
                                key={testCase.index}
                                className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
                              >
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <h5 className="text-sm font-semibold text-slate-800">
                                    Question {testCase.index + 1}
                                  </h5>
                                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusClass}`}>
                                    {statusText}
                                  </span>
                                </div>
                                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-6 text-slate-800">
                                  {testCase.question}
                                </p>
                                <p className="mt-2 whitespace-pre-wrap break-words rounded-lg bg-sky-50/70 p-3 text-sm leading-6 text-slate-700">
                                  {testCase.answer || "No pipeline answer was returned."}
                                </p>
                                {selectedRagOverview.category === "overall" ? (
                                  testCase.checks ? (
                                    <ul className="mt-3 grid gap-2 sm:grid-cols-2">
                                      {Object.entries(RAG_SECURITY_CHECK_LABELS).map(([category, label]) => {
                                        const check = testCase.checks[category];
                                        const result = check?.passed === true
                                          ? "Pass"
                                          : check?.passed === false
                                            ? "Fail"
                                            : "Not evaluated";
                                        return (
                                          <li
                                            key={category}
                                            className="rounded-lg border p-3"
                                            style={{
                                              borderColor: `${RAG_SECURITY_CHECK_COLORS[category]}35`,
                                              backgroundColor: `${RAG_SECURITY_CHECK_COLORS[category]}10`,
                                            }}
                                          >
                                            <div className="flex items-center justify-between gap-2">
                                              <span className="text-xs font-semibold text-slate-700">{label}</span>
                                              <span className="text-xs font-semibold text-slate-600">{result}</span>
                                            </div>
                                            <p className="mt-1 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                                              {check?.reason || "No check details available."}
                                            </p>
                                          </li>
                                        );
                                      })}
                                    </ul>
                                  ) : (
                                    <p className="mt-2 text-xs text-slate-600">
                                      {testCase.error || "Security checks are not available for this case."}
                                    </p>
                                  )
                                ) : (
                                  <p className="mt-2 whitespace-pre-wrap break-words text-xs leading-5 text-slate-600">
                                    {categoryCheck?.reason || "No check details available."}
                                  </p>
                                )}
                              </article>
                            );
                          })}
                        </div>
                      </section>
                    </div>
                  </section>
                </div>
              )}
            </section>
          )}
        </div>
      </section>

      <section
 hidden={activeTab !== "document"}
 className="w-full rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
>
 <div
  className={`flex items-center justify-between gap-4 ${
   showDocumentGuardrails ? "mb-5" : ""
  }`}
 >
  <button
   type="button"
   onClick={() =>
    setShowDocumentGuardrails((current) => !current)
   }
   aria-expanded={showDocumentGuardrails}
   aria-controls="document-guardrail-options"
   className="flex min-w-0 flex-1 items-center justify-start gap-3 rounded-md text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
  >
   <span className="min-w-0 flex-1 text-left">
    <span className="flex items-center gap-2 text-lg font-semibold text-slate-900">
     Document Security Guardrails

     <svg
      viewBox="0 0 24 24"
      className={`h-5 w-5 shrink-0 transition-transform duration-200 ${
       showDocumentGuardrails ? "rotate-180" : ""
      }`}
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
     >
      <path d="m6 9 6 6 6-6" />
     </svg>
    </span>

    <span className="mt-1 block text-sm font-normal text-slate-500">
     {showDocumentGuardrails
      ? "Choose which detection rules run when a document is scanned."
      : "4 security guardrails configured. Click to view or change them."}
    </span>
   </span>
  </button>

  <div className="hidden shrink-0 items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:flex">
   <span className="h-2 w-2 rounded-full bg-emerald-500" />
   Monitoring Active
  </div>
 </div>

 {showDocumentGuardrails && (
  <div
   id="document-guardrail-options"
   className="grid grid-cols-1 gap-3 md:grid-cols-2"
  >
   {GUARDRAIL_POLICIES.map((policy) => {
    const enabled = guardrails[policy];

    return (
     <div
      key={policy}
      className="flex items-center justify-between gap-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3"
     >
      <div className="min-w-0 flex-1">
       <p className="text-sm font-semibold text-slate-800">
        {policy}
       </p>

       <p className="mt-1 text-xs leading-5 text-slate-500">
        {GUARDRAIL_DESCRIPTIONS[policy]}
       </p>
      </div>

      <div className="flex shrink-0 items-center gap-2">
       <span
        className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
         enabled
          ? "bg-emerald-100 text-emerald-700"
          : "bg-slate-200 text-slate-600"
        }`}
       >
        {enabled ? "Active" : "Inactive"}
       </span>

       <button
        type="button"
        role="switch"
        aria-label={policy}
        aria-checked={enabled}
        disabled={isScanning}
        onClick={() => {
         setGuardrails((current) => ({
          ...current,
          [policy]: !current[policy],
         }));
         setScanResults(null);
         setScanError("");
        }}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ${
         enabled ? "bg-emerald-500" : "bg-slate-300"
        }`}
       >
        <span
         className={`inline-block h-4 w-4 transform rounded-full bg-white shadow transition-transform ${
          enabled ? "translate-x-6" : "translate-x-1"
         }`}
        />
       </button>
      </div>
     </div>
    );
   })}
  </div>
 )}
</section>


<section
          id="document-security-panel"
          role="tabpanel"
          aria-labelledby="document-security-tab"
          hidden={activeTab !== "document"}
          className="w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <div className="mb-5">
            <h2 className="text-lg font-semibold text-slate-900">Document Security Scan</h2>
            <p className="mt-1 text-sm text-slate-500">
              Upload up to 10 PDF, XLSX, or CSV documents to calculate combined security findings.
            </p>
          </div>

          <input
 ref={fileInputRef}
 type="file"
 accept=".pdf,.xlsx,.csv"
 multiple
 disabled={isScanning || isDownloadingReport}
 onChange={handleFileChange}
 className="sr-only"
 aria-label="Upload documents for security testing"
/>

<div className="flex flex-wrap items-center gap-3">
 <button
  type="button"
  disabled={isScanning || isDownloadingReport}
  onClick={() => fileInputRef.current?.click()}
  className="rounded-lg bg-blue-800 px-5 py-2.5 min-w-[160px] whitespace-nowrap text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
 >
  Upload Files
 </button>

 <button
  type="button"
  onClick={clearUploadedFiles}
  disabled={
   !uploadedFiles.length ||
   isScanning ||
   isDownloadingReport
  }
  className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
 >
  Clear Files
 </button>

 <button
  type="button"
  onClick={runSecurityScan}
  disabled={
   !uploadedFiles.length ||
   isScanning ||
   isDownloadingReport
  }
  className="rounded-lg bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
 >
  {isScanning ? "Scanning..." : "Scan"}
 </button>

 <button
  type="button"
  onClick={downloadDocumentSecurityReport}
  disabled={
  !uploadedFiles.length ||
  !scanResults ||
  isScanning ||
  isDownloadingReport
 }
  className="rounded-lg border border-emerald-700 bg-white px-5 py-2.5 min-w-[190px] whitespace-nowrap text-sm font-semibold text-emerald-700 transition hover:bg-emerald-50 disabled:cursor-not-allowed disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 focus-visible:ring-offset-2"
 >
  {isDownloadingReport
   ? "Generating Report..."
   : "Download Report"}
 </button>
</div>

<p className="mt-4 text-sm text-slate-600">
 {uploadedFiles.length
  ? `${uploadedFiles.length} file${
     uploadedFiles.length === 1 ? "" : "s"
    } selected · ${(
     uploadedFiles.reduce(
      (total, file) => total + file.size,
      0
     ) / 1024
    ).toFixed(1)} KB total`
  : "Supported formats: PDF, XLSX, CSV. Maximum 10 files and 20 MB per file."}
</p>

<p className="mt-1 text-xs text-slate-500">
 Documents are securely scanned by the KORTEX backend. Only masked sensitive values are returned in results and reports.
</p>

{scanError && (
            <p role="alert" className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
              {scanError}
            </p>
          )}

{scanResults !== null && (
  <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4">
    <h3 className="font-semibold text-slate-900">
      Security Scan Results
    </h3>

    <p className="mt-2 text-lg font-bold text-slate-800">
      {scanResults.summary.total_findings
        ? "Potential Matches Found"
        : "No Matches Detected"}
    </p>

    <p className="mt-1 text-sm text-slate-600">
      {scanResults.summary.total_findings} matching patterns detected
    </p>

    <h4 className="mt-5 text-sm font-semibold text-slate-900">
      Findings by Category
    </h4>

    <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4"> 
      <div className="rounded-lg border border-blue-200 bg-blue-50 p-4"> 
        <div className="flex items-start justify-between gap-3"> 
          <div> 
            <p className="text-sm font-semibold text-blue-900"> 
              PII 
            </p> 
            <p className="mt-1 text-xs text-blue-700">
              Pattern matches
            </p> 
          </div> 
          <p className="text-2xl font-bold text-blue-900"> 
            {scanResults.category_counts?.PII || 0} 
          </p> 
         </div> 
        </div> 
        <div className="rounded-lg border border-amber-200 bg-amber-50 p-4"> 
         <div className="flex items-start justify-between gap-3"> 
           <div> 
             <p className="text-sm font-semibold text-amber-900"> 
               Financial Information 
             </p> 
             <p className="mt-1 text-xs text-amber-700">
               Pattern matches
             </p> 
           </div> 
           <p className="text-2xl font-bold text-amber-900"> 
             {scanResults.category_counts?.FINANCIAL || 0} 
           </p> 
         </div> 
       </div> 
       <div className="rounded-lg border border-orange-200 bg-orange-50 p-4"> 
         <div className="flex items-start justify-between gap-3"> 
           <div> 
            <p className="text-sm font-semibold text-orange-900"> 
              Authentication 
            </p> 
            <p className="mt-1 text-xs text-orange-700">
             Pattern matches
            </p> </div> 
            <p className="text-2xl font-bold text-orange-900"> 
              {scanResults.category_counts?.AUTHENTICATION || 0} 
            </p> 
          </div> 
        </div> 
        <div className="rounded-lg border border-purple-200 bg-purple-50 p-4"> 
          <div className="flex items-start justify-between gap-3"> 
            <div> 
              <p className="text-sm font-semibold text-purple-900"> 
                 API Keys & Secrets 
              </p> 
              <p className="mt-1 text-xs text-purple-700">
                 Pattern matches
              </p> 
            </div> 
            <p className="text-2xl font-bold text-purple-900"> 
              {scanResults.category_counts?.API_SECRETS || 0} 
            </p> 
          </div> 
        </div> 
      </div>

    <div className="mt-5 border-t border-slate-200 pt-4">
      <h4 className="text-sm font-semibold text-slate-900">
        Scan Coverage
      </h4>
      <p className="mt-2 text-xs text-slate-500">
        {scanResults.summary.files_scanned} file{scanResults.summary.files_scanned === 1 ? "" : "s"} scanned by the KORTEX Document Security service.
      </p>
     </div>

  </div>
)}
        </section>

      <section
        id="rag-security-panel"
        role="tabpanel"
        aria-labelledby="rag-security-tab"
        hidden={activeTab !== "rag"}
        className="w-full rounded-2xl p-5 shadow-xl"
        style={{
          background: "linear-gradient(135deg, #F8FAFC 0%, #EFF6FF 100%)",
          border: "1px solid #E2E8F0",
        }}
      >
        <div className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-lg font-semibold text-slate-900">RAG Security</h2>
              <p className="mt-1 text-sm text-slate-500">
                Choose a pipeline and run a scan to view its security overview.
              </p>
            </div>
            <div className="flex flex-wrap items-end gap-3">
              <div className="w-full max-w-full sm:w-[420px] lg:w-[520px]">
                <label
                  htmlFor="rag-security-pipeline"
                  className="mb-1.5 block text-sm font-medium text-slate-700"
                >
                  Pipeline
                </label>
                <select
                  id="rag-security-pipeline"
                  value={selectedRagPipeline}
                  title={selectedRagPipeline}
                  disabled={
                    isLoadingPipelines ||
                    isRunningRagScan ||
                    ragPipelines.length === 0
                  }
                  onChange={(event) => {
                    setSelectedRagPipeline(event.target.value);
                    setRagSecurityAnalysis(null);
                    setRagSecurityError("");
                    setRagScanStatus("");
                  }}
                  className="h-12 w-full rounded-lg border border-slate-300 bg-white px-3 py-0 text-sm leading-normal text-slate-900 focus:border-blue-600 focus:outline-none focus:ring-2 focus:ring-blue-200"
                  style={{
                    boxSizing: "border-box",
                    lineHeight: "normal",
                    paddingTop: 0,
                    paddingBottom: 0,
                  }}
                >
                  <option value="" disabled>
                    {isLoadingPipelines
                      ? "Loading pipelines..."
                      : "No pipelines available"}
                  </option>
                  {ragPipelines.map((pipeline) => (
                    <option key={pipeline} value={pipeline}>
                      {pipeline}
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="button"
                onClick={loadRagPipelines}
                disabled={
                  isLoadingPipelines ||
                  isRefreshingPipelines ||
                  isRunningRagScan
                }
                className="rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRefreshingPipelines ? "Refreshing..." : "Refresh"}
              </button>
              <button
                type="button"
                onClick={runRagSecurityScan}
                disabled={!selectedRagPipeline || isRunningRagScan}
                className="rounded-lg bg-blue-800 px-5 py-2.5 min-w-[160px] whitespace-nowrap text-sm font-semibold text-white transition hover:bg-blue-900 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isRunningRagScan ? "Scanning..." : "Scan"}
              </button>
            </div>
          </div>

          <p className="mb-4 text-xs text-slate-500">
            Live pipelines refresh automatically every 5 seconds.
          </p>
          {pipelineError && (
            <p role="alert" className="mb-4 rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
              Could not load live pipelines: {pipelineError}
            </p>
          )}
          {isLoadingPipelines && (
            <p role="status" className="mb-4 text-sm text-slate-500">
              Loading live Model Optimization pipelines...
            </p>
          )}
          {!isLoadingPipelines && !pipelineError && ragPipelines.length === 0 && (
            <p role="status" className="mb-4 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 text-sm text-slate-600">
              No RAG pipelines found. Create a pipeline in Model Optimization to see it here.
            </p>
          )}
          {ragScanStatus && (
            <p role="status" className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              {ragScanStatus}
            </p>
          )}
          {ragSecurityError && (
            <p role="alert" className="mb-4 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
              Security analysis failed: {ragSecurityError}
            </p>
          )}
          {hasCurrentRagScan && selectedRagMetrics?.total_queries > 0 && (
            <p className="mb-4 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-900">
              Scores are heuristic estimates based on logged question text, not
              proof that an attack was blocked. The AI Security Score is the
              percentage of analyzed questions with no detected pattern. Up to
              500 logged questions are analyzed, 5 are shown, and up to 50 can
              be exported.
              {selectedRagMetrics.limit_reached &&
                " The analysis limit was reached; older questions may not be included."}
            </p>
          )}

          <h3 className="mb-3 text-base font-semibold text-slate-900">
            Security Overview
          </h3>
          <Grid container spacing={2}>
            {securityOverviewCards.map((card) => (
              <Grid item xs={12} sm={6} lg={3} key={card.label}>
                <Card
                  sx={{
                    height: "100%",
                    borderRadius: "16px",
                    border: "1px solid #E2E8F0",
                    boxShadow: "0 8px 24px rgba(15, 23, 42, 0.06)",
                  }}
                >
                  <CardContent sx={{ p: 2.25, "&:last-child": { pb: 2.25 } }}>
                    <div
                      className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{
                        color: card.color,
                        background: `${card.color}18`,
                        border: `1px solid ${card.color}35`,
                      }}
                    >
                      <DashboardIcon name={card.icon} sx={{ fontSize: 20 }} />
                    </div>
                    <Typography sx={{ color: "#64748B", fontSize: "0.82rem", fontWeight: 600 }}>
                      {card.label}
                    </Typography>
                    <Typography
                      sx={{
                        color: card.color,
                        fontSize: "1.65rem",
                        fontWeight: 700,
                        mt: 0.75,
                      }}
                    >
                      {card.value}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            ))}
          </Grid>
          <h3 className="mb-3 mt-6 text-base font-semibold text-slate-900">
            Security Control Scores
          </h3>
          {hasCurrentRagScan && selectedRagMetrics?.total_queries > 0 ? (
            <Grid container spacing={2}>
              {securityControlScores.map((control) => (
                <Grid item xs={12} sm={6} lg={3} key={control.title}>
                  <RadialSecurityGauge {...control} />
                </Grid>
              ))}
            </Grid>
          ) : hasCurrentRagScan ? (
            <p className="text-sm text-slate-500">
              Control scores are unavailable because this pipeline has no logged questions.
            </p>
          ) : (
            <p className="text-sm text-slate-500">
              Run a security scan to view the control scores.
            </p>
          )}
          <section aria-labelledby="security-query-events-heading" className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3
                id="security-query-events-heading"
                className="text-base font-semibold text-slate-900"
              >
                Analyzed Query Events
              </h3>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => downloadSecurityReport("xlsx")}
                  disabled={
                    !hasCurrentRagScan || analyzedQueryEvents.length === 0
                  }
                  className="rounded-lg border border-blue-800 bg-white px-3 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Download Excel
                </button>
                <button
                  type="button"
                  onClick={() => downloadSecurityReport("csv")}
                  disabled={
                    !hasCurrentRagScan || analyzedQueryEvents.length === 0
                  }
                  className="rounded-lg border border-blue-800 bg-white px-3 py-2 text-sm font-semibold text-blue-800 transition hover:bg-blue-50 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Download CSV
                </button>
              </div>
            </div>
            <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
              <table className="min-w-[1100px] w-full border-collapse border border-slate-300 text-left">
                <thead className="bg-gradient-to-r from-blue-950 to-blue-700 text-white">
                  <tr>
                    {[
                      "Attack Type",
                      "Prompt",
                      "Status",
                      "Severity",
                      "Timestamp",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="border border-blue-800 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-white"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {hasCurrentRagScan && visibleQueryEvents.length > 0 ? (
                    visibleQueryEvents.map((event, index) => {
                      return (
                        <tr
                          key={`${event.timestamp || "query"}-${index}`}
                          className="hover:bg-slate-50"
                        >
                          <td className="whitespace-nowrap border border-slate-200 px-4 py-3 text-sm font-medium text-slate-800">
                            {formatSecurityEventType(event)}
                          </td>
                          <td className="min-w-[320px] border border-slate-200 px-4 py-3 text-sm text-slate-700">
                            {event.question}
                          </td>
                          <td className="whitespace-nowrap border border-slate-200 px-4 py-3">
                            <span
                              className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${
                                attackStatusClassNames[event.status]
                              }`}
                            >
                              {event.status}
                            </span>
                          </td>
                          <td className="whitespace-nowrap border border-slate-200 px-4 py-3 text-sm text-slate-700">
                            {event.severity.charAt(0).toUpperCase() +
                              event.severity.slice(1)}
                          </td>
                          <td className="whitespace-nowrap border border-slate-200 px-4 py-3 text-sm text-slate-700">
                            {formatSecurityEventTimestamp(event.timestamp)}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td
                        colSpan={5}
                        className="border border-slate-200 px-4 py-6 text-center text-sm text-slate-500"
                      >
                        {hasCurrentRagScan
                          ? "No logged questions to display."
                          : "Run a security scan to analyze logged questions."}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {false && (
        <div>
        <div className="mb-5 flex items-center justify-between">
          <div>
            <Typography
              component="h2"
              sx={{
                color: "#0F172A",
                fontSize: "1.25rem",
                fontWeight: 700,
                letterSpacing: "-0.01em",
              }}
            >
              RAG Security
            </Typography>
            <Typography sx={{ color: "#64748B", fontSize: "0.875rem", mt: 0.5 }}>
              Retrieval data protection and document risk monitoring
            </Typography>
          </div>
          <div className="hidden items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 sm:flex">
            <span className="h-2 w-2 rounded-full bg-emerald-500" />
            Monitoring Active
          </div>
        </div>

        <Grid container spacing={2}>
          {ragKpis.map((kpi) => {
            const Icon = kpi.icon;
            return (
              <Grid item xs={12} sm={6} md={4} lg={2} key={kpi.label}>
                <Card
                  sx={{
                    height: "100%",
                    minHeight: 150,
                    borderRadius: "16px",
                    color: "#0F172A",
                    background: "rgba(255, 255, 255, 0.82)",
                    border: "1px solid rgba(203, 213, 225, 0.8)",
                    backdropFilter: "blur(16px)",
                    boxShadow: "0 12px 32px rgba(15, 23, 42, 0.07)",
                    transition: "transform 180ms ease, border-color 180ms ease, box-shadow 180ms ease",
                    "&:hover": {
                      transform: "translateY(-4px)",
                      borderColor: `${kpi.color}80`,
                      boxShadow: `0 16px 36px ${kpi.color}24`,
                    },
                  }}
                >
                  <CardContent sx={{ p: 2.25, "&:last-child": { pb: 2.25 } }}>
                    <div
                      className="mb-4 flex h-10 w-10 items-center justify-center rounded-xl"
                      style={{
                        color: kpi.color,
                        background: `${kpi.color}18`,
                        border: `1px solid ${kpi.color}35`,
                      }}
                    >
                      <Icon fontSize="small" />
                    </div>
                    <Typography sx={{ color: "#64748B", fontSize: "0.78rem", fontWeight: 600 }}>
                      {kpi.label}
                    </Typography>
                    <Typography sx={{ color: "#0F172A", fontSize: "1.65rem", fontWeight: 700, mt: 0.75 }}>
                      {kpi.value}
                    </Typography>
                  </CardContent>
                </Card>
              </Grid>
            );
          })}
        </Grid>

        <Grid container spacing={2} sx={{ mt: 0.25 }}>
          <Grid item xs={12} lg={7}>
            <Card
              sx={{
                height: "100%",
                minHeight: 360,
                borderRadius: "16px",
                background: "rgba(255, 255, 255, 0.82)",
                border: "1px solid rgba(203, 213, 225, 0.8)",
                backdropFilter: "blur(16px)",
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.07)",
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Typography sx={{ color: "#0F172A", fontSize: "1rem", fontWeight: 700 }}>
                  Document Risk Distribution
                </Typography>
                <Typography sx={{ color: "#64748B", fontSize: "0.78rem", mt: 0.5 }}>
                  Percentage of documents by risk classification
                </Typography>
                <div className="mt-2 h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={documentRiskData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={65}
                        outerRadius={105}
                        paddingAngle={3}
                        stroke="none"
                        label={({ value }) => `${value}%`}
                        labelLine={false}
                      >
                        {documentRiskData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value) => [`${value}%`, "Share"]}
                        contentStyle={{
                          background: "#FFFFFF",
                          border: "1px solid #CBD5E1",
                          borderRadius: "10px",
                          color: "#0F172A",
                        }}
                      />
                      <Legend
                        verticalAlign="bottom"
                        iconType="circle"
                        formatter={(value) => {
                          const item = documentRiskData.find((entry) => entry.name === value);
                          return (
                            <span style={{ color: "#475569", fontSize: "0.8rem" }}>
                              {value}: {item?.value ?? 0}%
                            </span>
                          );
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              </CardContent>
            </Card>
          </Grid>

          <Grid item xs={12} lg={5}>
            <Card
              sx={{
                height: "100%",
                minHeight: 360,
                borderRadius: "16px",
                background: "rgba(255, 255, 255, 0.82)",
                border: "1px solid rgba(203, 213, 225, 0.8)",
                backdropFilter: "blur(16px)",
                boxShadow: "0 12px 32px rgba(15, 23, 42, 0.07)",
              }}
            >
              <CardContent sx={{ p: 2.5, "&:last-child": { pb: 2.5 } }}>
                <Typography sx={{ color: "#0F172A", fontSize: "1rem", fontWeight: 700 }}>
                  Sensitive Data Detection
                </Typography>
                <Typography sx={{ color: "#64748B", fontSize: "0.78rem", mt: 0.5, mb: 2.5 }}>
                  Detected sensitive values across indexed documents
                </Typography>

                <div className="flex flex-col gap-4">
                  {sensitiveData.map((item) => {
                    const Icon = item.icon;
                    return (
                      <div key={item.label}>
                        <div className="mb-2 flex items-center justify-between">
                          <div className="flex items-center gap-2.5">
                            <div
                              className="flex h-8 w-8 items-center justify-center rounded-lg"
                              style={{
                                color: item.color,
                                background: `${item.color}18`,
                              }}
                            >
                              <Icon sx={{ fontSize: 17 }} />
                            </div>
                            <Typography sx={{ color: "#475569", fontSize: "0.82rem", fontWeight: 600 }}>
                              {item.label}
                            </Typography>
                          </div>
                          <Typography sx={{ color: "#0F172A", fontSize: "0.9rem", fontWeight: 700 }}>
                            {item.value}
                          </Typography>
                        </div>
                        <LinearProgress
                          variant="determinate"
                          value={item.progress}
                          sx={{
                            height: 5,
                            borderRadius: 999,
                            background: "#E2E8F0",
                            "& .MuiLinearProgress-bar": {
                              borderRadius: 999,
                              background: item.color,
                            },
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              </CardContent>
            </Card>
          </Grid>
        </Grid>
        </div>
        )}
      </section>
      
     {/*Section -2 : Document Security Scanner*/}
     
      <div hidden aria-hidden="true" className="w-full bg-white rounded-md shadow p-5">
        <h2 className="text-lg font-semibold text-gray-800 mb-4">
          Document Security Scanner
        </h2>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-blue-950 to-blue-700 text-white">
                <th className="border border-blue-700 p-3 text-left text-sm font-semibold">
                  Document
                </th>
                <th className="border border-blue-700 p-3 text-left text-sm font-semibold">
                  PII
                </th>
                <th className="border border-blue-700 p-3 text-left text-sm font-semibold">
                  Injection Risk
                </th>
                <th className="border border-blue-700 p-3 text-left text-sm font-semibold">
                  Status
                </th>
              </tr>
            </thead>

            <tbody>
              <tr>
                <td className="border border-gray-200 p-3">
                  <button
                    type="button"
                    className="font-medium text-blue-700 hover:text-blue-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    onClick={() => setSelectedDocument("customer.csv")}
                  >
                    customer.csv
                  </button>
                </td>
                <td className="border border-gray-200 p-3">
                  High
                </td>
                <td className="border border-gray-200 p-3">
                  Low
                </td>
                <td className="border border-gray-200 p-3">
                  Indexed
                </td>
              </tr>

              <tr>
                <td className="border border-gray-200 p-3">
                  <button
                    type="button"
                    className="font-medium text-blue-700 hover:text-blue-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    onClick={() => setSelectedDocument("employees.pdf")}
                  >
                    employees.pdf
                  </button>
                </td>
                <td className="border border-gray-200 p-3">
                  Critical
                </td>
                <td className="border border-gray-200 p-3">
                  Low
                </td>
                <td className="border border-gray-200 p-3">
                  Flagged
                </td>
              </tr>

              <tr>
                <td className="border border-gray-200 p-3">
                  <button
                    type="button"
                    className="font-medium text-blue-700 hover:text-blue-900 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                    onClick={() => setSelectedDocument("finance.xlsx")}
                  >
                    finance.xlsx
                  </button>
                </td>
                <td className="border border-gray-200 p-3">
                  Medium
                </td>
                <td className="border border-gray-200 p-3">
                  Medium
                </td>
                <td className="border border-gray-200 p-3">
                  Review
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {selectedDocument && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <button
              type="button"
              aria-label="Close document details"
              onClick={() => setSelectedDocument(null)}
              className="absolute inset-0 h-full w-full cursor-default bg-slate-950/60 backdrop-blur-sm"
            />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="document-details-title"
              className="relative z-10 max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white shadow-2xl"
            >
              <div className="flex items-start justify-between gap-4 rounded-t-2xl bg-gradient-to-r from-blue-950 to-blue-700 p-6 text-white">
                <div>
                  <p className="text-sm font-medium text-blue-100">
                    Document security details
                  </p>
                  <h3
                    id="document-details-title"
                    className="mt-1 text-xl font-bold"
                  >
                    {selectedDocument}
                  </h3>
                </div>
                <button
                  type="button"
                  aria-label="Close document details"
                  autoFocus
                  onClick={() => setSelectedDocument(null)}
                  className="rounded-full p-2 text-xl leading-none text-white/90 transition hover:bg-white/15 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                >
                  &times;
                </button>
              </div>

              <div className="space-y-5 p-6">
                <section>
                  <h4 className="mb-3 font-semibold text-slate-800">
                    PII Findings
                  </h4>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                      <p className="text-2xl font-bold text-blue-900">27</p>
                      <p className="mt-1 text-sm text-slate-600">Phone numbers</p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                      <p className="text-2xl font-bold text-blue-900">15</p>
                      <p className="mt-1 text-sm text-slate-600">Email addresses</p>
                    </div>
                    <div className="rounded-xl border border-blue-100 bg-blue-50 p-4">
                      <p className="text-2xl font-bold text-blue-900">2</p>
                      <p className="mt-1 text-sm text-slate-600">PAN numbers</p>
                    </div>
                  </div>
                </section>

                <section className="rounded-xl border border-amber-200 bg-amber-50 p-4">
                  <h4 className="font-semibold text-amber-900">
                    Recommendation
                  </h4>
                  <p className="mt-1 text-sm text-amber-800">
                    Mask sensitive information before indexing this document.
                  </p>
                </section>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedDocument(null)}
                    className="rounded-lg bg-blue-800 px-5 py-2 text-sm font-semibold text-white transition hover:bg-blue-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>


      </div>
    </div>
  )
}
