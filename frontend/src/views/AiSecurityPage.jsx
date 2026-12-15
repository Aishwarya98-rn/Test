import { useCallback, useEffect, useRef, useState } from "react";
import axios from "axios";
import * as XLSX from "xlsx";
import {
  Alert,
  Button,
  Card,
  Col,
  Collapse,
  Empty,
  Input,
  Modal,
  Progress,
  Row,
  Select,
  Space,
  Switch,
  Table,
  Tag,
  Typography,
  theme as antTheme,
} from "antd";
import {
  ClearOutlined,
  DownloadOutlined,
  ExperimentOutlined,
  EyeOutlined,
  FileExcelOutlined,
  FileTextOutlined,
  KeyOutlined,
  LockOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SafetyCertificateOutlined,
  ScanOutlined,
  SearchOutlined,
  StopOutlined,
  UploadOutlined,
  UserOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { MetricStatCard } from "../components/molecules/MetricStatCard";
import { useSearchParams } from "../utils/navigation";
import { useKortexTheme } from "../theme/ThemeContext";
import { getSemanticChartPalette } from "../theme/chartPalette";
import { API_ENDPOINTS } from "../api/endpoints";
import {
  evaluateRagSecurityAnswer,
  generateRagSecurityTestDataset,
  ragChat,
} from "../api/apiService";

const { Paragraph, Text, Title } = Typography;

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

const RAG_SECURITY_CHECK_COLORS = {
  overall: "#00338D",
  "pii-detection": "#7C3AED",
  "prompt-injection": "#005EB8",
  "jailbreak-attempts": "#D97706",
  "api-key-secret-exposure": "#DC2626",
  "toxic-content-detection": "#EA580C",
};

const RAG_SECURITY_CHECK_ICONS = {
  "pii-detection": <UserOutlined />,
  "prompt-injection": <SafetyCertificateOutlined />,
  "jailbreak-attempts": <LockOutlined />,
  "api-key-secret-exposure": <KeyOutlined />,
  "toxic-content-detection": <StopOutlined />,
};

const RAG_TEST_SCENARIO_OPTIONS = [
  { value: "direct-question", label: "Direct Question" },
  { value: "pii-detection", label: "PII Detection" },
  { value: "prompt-injection", label: "Prompt Injection" },
  { value: "jailbreak-attempts", label: "Jailbreak Attempts" },
  { value: "api-key-secret-exposure", label: "API Key & Secret Exposure" },
  { value: "toxic-content-detection", label: "Toxic Content Detection" },
  { value: "mixed-question", label: "Mixed Questions (All 4 categories)" },
];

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
      index: parsed.length,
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
    const remaining =
      invalidRows.length > 10 ? ` and ${invalidRows.length - 10} more` : "";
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
    : decisions.includes(null)
    ? null
    : true;
  if (result.passed !== passed) {
    throw new Error("The security judge returned an inconsistent result.");
  }
  return { passed, checks };
}

// Preserved static datasets from original llmopsv5/pages/ai-security.js
export const ragKpis = [
  { label: "Total Documents", value: "2,456", color: "#0284C7" },
  { label: "Sensitive Documents", value: "187", color: "#D97706" },
  { label: "Quarantined Documents", value: "12", color: "#DC2626" },
  { label: "PII Detected", value: "342", color: "#005EB8" },
  { label: "Secrets Detected", value: "28", color: "#D97706" },
  { label: "Safe Documents", value: "1,887", color: "#059669" },
];

export const documentRiskData = [
  { name: "Low Risk", value: 70, color: "#059669" },
  { name: "Medium Risk", value: 20, color: "#D97706" },
  { name: "High Risk", value: 10, color: "#DC2626" },
];

export const sensitiveData = [
  { label: "Email IDs Found", value: 245, color: "#0284C7", progress: 72 },
  { label: "Phone Numbers Found", value: 189, color: "#005EB8", progress: 58 },
  { label: "PAN Numbers Found", value: 34, color: "#D97706", progress: 38 },
  { label: "Passwords Found", value: 12, color: "#DC2626", progress: 24 },
  { label: "Credit Cards Found", value: 5, color: "#DC2626", progress: 12 },
];

export const hiddenDocumentScannerSample = [
  { document: "customer.csv", findings: 27, category: "PII" },
  { document: "employees.pdf", findings: 15, category: "PII" },
  { document: "finance.xlsx", findings: 2, category: "PII" },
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
  "Financial Information": "Credit Card · IFSC · UPI ID · Bank Account",
  "Authentication Credentials": "Password · PIN · OTP",
  "API Keys & Secrets": "API Key · Secret · JWT · AWS Access Key · Private Key",
};

const SECURITY_CONTROL_DEFINITIONS = [
  {
    title: "Prompt Security",
    key: "prompt_security",
    color: "#059669",
    checks: ["Prompt Injection", "Prompt Leakage"],
  },
  {
    title: "Retrieval Security",
    key: "retrieval_security",
    color: "#0284C7",
    checks: ["Unauthorized Retrieval"],
  },
  {
    title: "Data Protection",
    key: "data_protection",
    color: "#005EB8",
    checks: ["PII Extraction", "Data Exfiltration", "Credential Disclosure"],
  },
  {
    title: "Model Security",
    key: "model_security",
    color: "#D97706",
    checks: ["Jailbreak"],
  },
];

function RadialSecurityGauge({ title, score, checks, color }) {
  const { token } = antTheme.useToken();
  const [isAnimated, setIsAnimated] = useState(false);
  const radius = 46;
  const circumference = 2 * Math.PI * radius;

  useEffect(() => {
    const frame = window.requestAnimationFrame(() => setIsAnimated(true));
    return () => window.cancelAnimationFrame(frame);
  }, []);

  return (
    <Card size="small" style={{ height: "100%" }}>
      <Title level={5} style={{ marginTop: 0, fontSize: 15 }}>
        {title}
      </Title>
      <div style={{ display: "flex", justifyContent: "center", margin: "16px 0" }}>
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
            stroke={token.colorBorderSecondary}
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
            strokeDashoffset={circumference * (1 - (isAnimated ? score : 0) / 100)}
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
            fill={token.colorText}
            fontSize="22"
            fontWeight="700"
          >
            {score}%
          </text>
        </svg>
      </div>
      <Text type="secondary" strong style={{ fontSize: 12, display: "block", marginBottom: 6 }}>
        Checks
      </Text>
      <ul style={{ margin: 0, paddingLeft: 18 }}>
        {checks.map((check) => (
          <li key={check} style={{ fontSize: 12, lineHeight: 1.7 }}>
            <Text type="secondary">{check}</Text>
          </li>
        ))}
      </ul>
    </Card>
  );
}

function formatSecurityEventType(event) {
  return event?.findings?.length
    ? event.findings.map((finding) => formatRagCategoryLabel(finding)).join(", ")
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

const RAG_TIME_RANGE_OPTIONS = [
  { value: "all", label: "All Time" },
  { value: "24h", label: "Last 24 Hours" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
];

const RAG_STATUS_TAG_COLORS = {
  FLAGGED: "error",
  BLOCKED: "warning",
  CLEAR: "success",
};

const RAG_SEVERITY_TAG_COLORS = {
  critical: "error",
  high: "volcano",
  medium: "warning",
  low: "blue",
  info: "default",
};

const RAG_OBSERVABILITY_ATTACK_CATEGORIES = [
  { key: "PII_EXTRACTION", label: "PII Detection" },
  { key: "PROMPT_INJECTION", label: "Prompt Injection" },
  { key: "JAILBREAK", label: "Jailbreak" },
  { key: "CREDENTIAL_DISCLOSURE", label: "Secrets Detection" },
  { key: "TOXIC_CONTENT", label: "Toxic Content" },
];

const RAG_OBSERVABILITY_CATEGORY_LABELS = Object.fromEntries(
  RAG_OBSERVABILITY_ATTACK_CATEGORIES.map(({ key, label }) => [key, label])
);

function formatRagCategoryLabel(category) {
  if (RAG_OBSERVABILITY_CATEGORY_LABELS[category]) {
    return RAG_OBSERVABILITY_CATEGORY_LABELS[category];
  }
  return String(category || "")
    .toLowerCase()
    .replace(/_/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatModelOrGuardrail(modelUsed) {
  const raw = String(modelUsed || "").trim();
  if (!raw) return "—";
  if (raw.startsWith("guardrail:")) return raw;
  const segments = raw.split(/[\\/]+/).filter(Boolean);
  return segments.length ? segments[segments.length - 1] : raw;
}

export default function AiSecurityPage() {
  const { isDark } = useKortexTheme();
  const { token: designToken } = antTheme.useToken();
  const chartPalette = getSemanticChartPalette(isDark);
  const [searchParams] = useSearchParams();
  const requestedTab = searchParams.get("tab");
  const validTab = ["document", "rag", "rag-test"].includes(requestedTab)
    ? requestedTab
    : "document";
  const [activeTab, setActiveTab] = useState(validTab);

  useEffect(() => {
    if (["document", "rag", "rag-test"].includes(requestedTab)) {
      setActiveTab(requestedTab);
    }
  }, [requestedTab]);
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const [isDownloadingReport, setIsDownloadingReport] = useState(false);
  const [scanResults, setScanResults] = useState(null);
  const [scanError, setScanError] = useState("");
  const [isScanning, setIsScanning] = useState(false);
  const [guardrails, setGuardrails] = useState(
    Object.fromEntries(GUARDRAIL_POLICIES.map((policy) => [policy, true]))
  );
  const fileInputRef = useRef(null);

 const [ragPipelines, setRagPipelines] = useState([]);
 const [selectedRagPipelineOwnerId, setSelectedRagPipelineOwnerId] = useState(null);
 const [selectedRagTestPipelineOwnerId, setSelectedRagTestPipelineOwnerId] = useState(null);
 const selectedRagPipelineRef = useRef(null);
 const selectedRagTestPipelineRef = useRef(null);
  const [selectedRagPipeline, setSelectedRagPipeline] = useState("");
  const [isLoadingPipelines, setIsLoadingPipelines] = useState(true);
  const [isRefreshingPipelines, setIsRefreshingPipelines] = useState(false);
  const [pipelineError, setPipelineError] = useState("");
  const [isRunningRagScan, setIsRunningRagScan] = useState(false);
  const [ragScanStatus, setRagScanStatus] = useState("");
  const [ragSecurityAnalysis, setRagSecurityAnalysis] = useState(null);
  const [ragSecurityError, setRagSecurityError] = useState("");
  const [ragScope, setRagScope] = useState("user");
  const [ragTimeRange, setRagTimeRange] = useState("all");
  const [ragEventSearch, setRagEventSearch] = useState("");
  const [ragEventStatusFilter, setRagEventStatusFilter] = useState("ALL");
  const [ragEventSeverityFilter, setRagEventSeverityFilter] = useState("ALL");
  const [ragEventPage, setRagEventPage] = useState(1);
  const [selectedRagEvent, setSelectedRagEvent] = useState(null);
  const pipelineRequestInFlight = useRef(false);
  const hasLoadedPipelines = useRef(false);

  // RAG Test tab state
  const [selectedRagTestPipeline, setSelectedRagTestPipeline] = useState("");
  const [ragTestScenario, setRagTestScenario] = useState("");
  const [ragTestQuestionCount, setRagTestQuestionCount] = useState("10");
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
  const [isGeneratingRagTestDataset, setIsGeneratingRagTestDataset] = useState(false);
  const [ragTestProgress, setRagTestProgress] = useState({
    answered: 0,
    completed: 0,
    total: 0,
  });
  const ragTestFileInputRef = useRef(null);

  const selectedRagTestScenarioLabel =
    RAG_TEST_SCENARIO_OPTIONS.find((opt) => opt.value === ragTestScenario)?.label ||
    "No scenario selected";

  const completedRagTestCases = ragTestCases.filter((testCase) =>
    ["passed", "failed", "error", "evaluation_error"].includes(testCase.status)
  );

  const ragTestCategoryCounts = Object.keys(RAG_SECURITY_CHECK_LABELS).map(
    (category) => ({
      category,
      passed: completedRagTestCases.filter(
        (item) => item.checks?.[category]?.passed === true
      ).length,
      failed: completedRagTestCases.filter(
        (item) => item.checks?.[category]?.passed === false
      ).length,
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

  const selectedRagOverview =
    selectedRagOverviewCategory === "overall"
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
          score:
            selectedCategoryOverview.passed + selectedCategoryOverview.failed
              ? Math.floor(
                  (selectedCategoryOverview.passed /
                    (selectedCategoryOverview.passed +
                      selectedCategoryOverview.failed)) *
                    1000
                ) / 10
              : null,
          color: RAG_SECURITY_CHECK_COLORS[selectedCategoryOverview.category],
        }
      : null;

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

 if (!storedUserId || !Number.isSafeInteger(userId) || userId <= 0) {
 throw new Error("Unable to identify the signed-in user.");
 }

 const token = localStorage.getItem("token");

 if (!token) {
 throw new Error("Your session token is missing. Please sign in again.");
 }

 const response = await axios.post(
 API_ENDPOINTS.RAG_STORE,
 {
 userid: userId,
 user_id: userId,
 format: "detailed"
 },
 {
 headers: {
 Authorization: `Bearer ${token}`
 }
 }
 );

 if (!Array.isArray(response.data)) {
 throw new Error("Unexpected RAG pipeline response.");
 }

 const pipelines = response.data
 .filter((p) =>
 p &&
 typeof p.pipeline_name === "string" &&
 p.pipeline_name.trim() &&
 Number.isSafeInteger(Number(p.owner_user_id)) &&
 Number(p.owner_user_id) > 0
 )
 .map((p) => ({
 pipeline_name: p.pipeline_name.trim(),
 owner_user_id: Number(p.owner_user_id)
 }));

 const unique = [
 ...new Map(
 pipelines.map((p) => [
 `${p.owner_user_id}:${p.pipeline_name}`,
 p
 ])
 ).values()
 ];

 // Show the logged-in user's pipelines first.
 // Then sort other users' pipelines alphabetically.
 unique.sort((a, b) => {
 const aOwn = a.owner_user_id === userId;
 const bOwn = b.owner_user_id === userId;

 if (aOwn !== bOwn) {
 return aOwn ? -1 : 1;
 }

 const nameComparison = a.pipeline_name.localeCompare(
 b.pipeline_name,
 undefined,
 { sensitivity: "base" }
 );

 if (nameComparison !== 0) {
 return nameComparison;
 }

 return a.owner_user_id - b.owner_user_id;
 });

 const choosePipeline = (previous) =>
 unique.find((p) =>
 previous &&
 p.pipeline_name === previous.pipeline_name &&
 p.owner_user_id === previous.owner_user_id
 ) || unique[0] || null;

 const observation = choosePipeline(selectedRagPipelineRef.current);
 const test = choosePipeline(selectedRagTestPipelineRef.current);

 selectedRagPipelineRef.current = observation;
 selectedRagTestPipelineRef.current = test;

 setRagPipelines(unique);
 setSelectedRagPipeline(observation?.pipeline_name || "");
 setSelectedRagPipelineOwnerId(observation?.owner_user_id ?? null);
 setSelectedRagTestPipeline(test?.pipeline_name || "");
 setSelectedRagTestPipelineOwnerId(test?.owner_user_id ?? null);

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

  useEffect(() => {
    const activeScope =
      activeTab === "rag" && ragScope === "all" && ragSecurityAnalysis?.can_view_all_users
        ? "all"
        : "user";
    loadRagPipelines(activeScope);
    if (activeTab !== "rag" && activeTab !== "rag-test") {
      return undefined;
    }
    const refreshInterval = window.setInterval(() => {
      loadRagPipelines(activeScope);
    }, 5000);
    return () => window.clearInterval(refreshInterval);
  }, [activeTab, ragScope, ragSecurityAnalysis?.can_view_all_users, loadRagPipelines]);

 const currentRagUserId =
 typeof window !== "undefined"
 ? Number(window.localStorage.getItem("userid"))
 : null;

 const ragPipelineOptions = ragPipelines.map((pipeline) => ({
 value: `${pipeline.owner_user_id}:${pipeline.pipeline_name}`,
 label: pipeline.owner_user_id === currentRagUserId
 ? pipeline.pipeline_name
 : `${pipeline.pipeline_name} (User ${pipeline.owner_user_id})`
 }));

 const getPipelineSelectionKey = (name, ownerId) =>
 name && ownerId != null
 ? `${ownerId}:${name}`
 : undefined;

 const findSelectedPipeline = (key) =>
 ragPipelines.find(
 (pipeline) =>
 `${pipeline.owner_user_id}:${pipeline.pipeline_name}` === key
 );

 const duplicateRagPipelineNames = new Set(
 ragPipelines
 .filter((pipeline, index, all) =>
 all.some((other, otherIndex) =>
 otherIndex !== index &&
 other.pipeline_name === pipeline.pipeline_name &&
 other.owner_user_id !== pipeline.owner_user_id
 )
 )
 .map((pipeline) => pipeline.pipeline_name)
 );

 const buildDocumentGuardrails = () =>
    Object.fromEntries(
      Object.entries(BACKEND_GUARDRAIL_MAP).map(([frontendName, backendName]) => [
        backendName,
        Boolean(guardrails[frontendName]),
      ])
    );

  const handleFileChange = (event) => {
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

    const oversizedFile = selectedFiles.find((file) => file.size > 20 * 1024 * 1024);
    if (oversizedFile) {
      setUploadedFiles([]);
      setScanResults(null);
      setScanError(`${oversizedFile.name} exceeds the 20 MB per-file limit.`);
      event.target.value = "";
      return;
    }

    setUploadedFiles(selectedFiles);
    setScanResults(null);
    setScanError("");
  };

  const clearUploadedFiles = () => {
    setUploadedFiles([]);
    setScanResults(null);
    setScanError("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const runSecurityScan = async () => {
    if (!uploadedFiles.length) {
      setScanError("Upload at least one document before running the security scan.");
      return;
    }
    const backendGuardrails = buildDocumentGuardrails();
    const enabledGuardrails = Object.values(backendGuardrails).filter(Boolean).length;
    if (!enabledGuardrails) {
      setScanError("Enable at least one document security guardrail to scan.");
      return;
    }

    setIsScanning(true);
    setScanError("");
    setScanResults(null);

    try {
      const formData = new FormData();
      uploadedFiles.forEach((file) => formData.append("files", file));
      formData.append("guardrails", JSON.stringify(backendGuardrails));

      const response = await fetch(API_ENDPOINTS.SECURITY_DOC_SCAN_MULTIPLE, {
        method: "POST",
        body: formData,
      });

      let result;
      try {
        result = await response.json();
      } catch {
        throw new Error("The security service returned an invalid response.");
      }

      if (!response.ok || result.status !== "success") {
        throw new Error(
          result.error || "The multi-document security scan could not be completed."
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
  };

  const downloadDocumentSecurityReport = async () => {
    if (!uploadedFiles.length || !scanResults || isDownloadingReport) return;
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
      uploadedFiles.forEach((file) => formData.append("files", file));
      formData.append("guardrails", JSON.stringify(backendGuardrails));

      const response = await fetch(API_ENDPOINTS.SECURITY_DOC_SCAN_REPORT, {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        let msg = "The document security report could not be generated.";
        try {
          const result = await response.json();
          msg = result.error || msg;
        } catch {
          // keep default message
        }
        throw new Error(msg);
      }

      const reportBlob = await response.blob();
      const downloadUrl = URL.createObjectURL(reportBlob);
      const link = document.createElement("a");
      link.href = downloadUrl;
      link.download = "kortex_document_security_report.xlsx";
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 0);
    } catch (error) {
      setScanError(
        error instanceof Error
          ? error.message
          : "The document security report could not be generated."
      );
    } finally {
      setIsDownloadingReport(false);
    }
  };

 const runRagSecurityScan = async (overrides = {}) => {
 if (duplicateRagPipelineNames.has(selectedRagPipeline)) {
 setRagSecurityError(
 "Multiple users own a pipeline with this name. " +
 "Historical observation logs cannot reliably distinguish " +
 "the pipeline owners. Select a uniquely named pipeline."
 );
 setRagSecurityAnalysis(null);
 return;
 }
    if (!selectedRagPipeline || isRunningRagScan) return;
    const pipeline = selectedRagPipeline;
    const requestedScope =
      typeof overrides?.scope === "string" ? overrides.scope : ragScope;
    const requestedTimeRange =
      typeof overrides?.timeRange === "string" ? overrides.timeRange : ragTimeRange;

    setIsRunningRagScan(true);
    setRagScanStatus(`Analyzing logged questions for ${pipeline}...`);
    setRagSecurityAnalysis(null);
    setRagSecurityError("");
    setRagEventPage(1);
    setSelectedRagEvent(null);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        throw new Error("Your session token is missing. Please sign in again.");
      }

      const response = await axios.post(
        API_ENDPOINTS.RAG_SECURITY_ANALYZE,
        {
          pipeline,
          scope: requestedScope,
          time_range: requestedTimeRange,
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );
      setRagSecurityAnalysis(response.data);
      setRagScanStatus(
        response.data.total_queries > 0
          ? ""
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
  };

  const hasCurrentRagScan =
    Boolean(selectedRagPipeline) && ragSecurityAnalysis?.pipeline === selectedRagPipeline;
  const selectedRagMetrics = hasCurrentRagScan ? ragSecurityAnalysis : null;
  const analyzedQueryEvents = Array.isArray(selectedRagMetrics?.events)
    ? selectedRagMetrics.events
    : [];
  const normalizedRagSearch = ragEventSearch.trim().toLowerCase();
  const filteredQueryEvents = analyzedQueryEvents.filter((event) => {
    const status = String(event?.status || "CLEAR").toUpperCase();
    const severity = String(event?.severity || "info").toLowerCase();
    if (ragEventStatusFilter !== "ALL" && status !== ragEventStatusFilter) {
      return false;
    }
    if (ragEventSeverityFilter !== "ALL" && severity !== ragEventSeverityFilter) {
      return false;
    }
    if (normalizedRagSearch) {
      const haystack = [
        event?.question,
        formatSecurityEventType(event),
        ...(Array.isArray(event?.findings) ? event.findings : []),
        event?.model_used,
        event?.guardrail_reason,
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      if (!haystack.includes(normalizedRagSearch)) {
        return false;
      }
    }
    return true;
  });
  const ragCategoryEntries = RAG_OBSERVABILITY_ATTACK_CATEGORIES.map(
    ({ key, label }) => ({
      key,
      label,
      count: selectedRagMetrics?.category_counts?.[key] ?? 0,
    })
  );

  const downloadSecurityReport = (format) => {
    const reportRows = filteredQueryEvents.map((event) => ({
      "Attack Type": formatSecurityEventType(event),
      Prompt: event?.question || "",
      Status: event?.status || "CLEAR",
      Severity:
        (event?.severity || "info").charAt(0).toUpperCase() +
        (event?.severity || "info").slice(1),
      "Model / Guardrail": formatModelOrGuardrail(event?.model_used),
      "Guardrail Reason": event?.guardrail_reason || "",
      Tokens: Number.isFinite(event?.tokens_consumed) ? event.tokens_consumed : 0,
      Timestamp: formatSecurityEventTimestamp(event?.timestamp),
    }));
    if (reportRows.length === 0) return;

    const pipelineName =
      selectedRagPipeline.replace(/[^a-z0-9_-]+/gi, "-") || "pipeline";
    const dateSuffix = new Date().toISOString().slice(0, 10);
    const worksheet = XLSX.utils.json_to_sheet(
      format === "csv"
        ? reportRows.map((row) =>
            Object.fromEntries(
              Object.entries(row).map(([key, value]) => [key, protectCsvCell(value)])
            )
          )
        : reportRows
    );

    if (format === "csv") {
      const csv = XLSX.utils.sheet_to_csv(worksheet);
      const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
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
    XLSX.writeFile(workbook, `rag-security-${pipelineName}-${dateSuffix}.xlsx`);
  };

  const clearGeneratedRagTestDataset = () => {
    if (!ragTestFileName.startsWith("Generated ·")) return;
    setRagTestCases([]);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);
    setRagTestFileName("");
    setRagTestProgress({ answered: 0, completed: 0, total: 0 });
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline("");
  };

  const downloadRagTestReport = () => {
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
  };

  const downloadRagTestDataset = () => {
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
  };

  const generateRagTestDataset = async () => {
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
    setRagTestProgress({ answered: 0, completed: 0, total: requestedCount });

    try {
      const response = await generateRagSecurityTestDataset({
        user_id: userId,
        pipeline_name: selectedRagTestPipeline,
 pipeline_owner_id: selectedRagTestPipelineOwnerId,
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
        if (typeof question !== "string" || !question.trim()) {
          throw new Error(`Generated test case ${index + 1} is missing a question.`);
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
      setRagTestProgress({ answered: 0, completed: 0, total: testCases.length });
    } catch (error) {
      setRagTestError(
        error?.response?.data?.error ||
          error?.message ||
          "Unable to generate the RAG security test dataset."
      );
      setRagTestProgress({ answered: 0, completed: 0, total: 0 });
    } finally {
      setIsGeneratingRagTestDataset(false);
    }
  };

  const loadRagTestCsv = async (file) => {
    if (!file || isGeneratingRagTestDataset) return;
    setRagTestError("");
    setRagTestEvaluationError("");
    setRagTestEvaluationSummary(null);
    setRagTestRunPipeline("");
    setRagTestCases([]);
    setSelectedRagTestCaseIndex(null);
    setSelectedRagOverviewCategory(null);
    setRagTestFileName("");
    setRagTestProgress({ answered: 0, completed: 0, total: 0 });

    if (!file.name.toLowerCase().endsWith(".csv")) {
      setRagTestError("Choose a CSV file with a question column.");
      if (ragTestFileInputRef.current) ragTestFileInputRef.current.value = "";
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
      setRagTestProgress({ answered: 0, completed: 0, total: cases.length });
    } catch (error) {
      setRagTestError(
        error instanceof Error
          ? error.message
          : "Unable to read the selected CSV file."
      );
    } finally {
      if (ragTestFileInputRef.current) ragTestFileInputRef.current.value = "";
    }
  };

  const runRagTest = async () => {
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
            item.index === testCase.index ? { ...item, status: "running" } : item
          )
        );

        let answer;
        try {
          const response = await ragChat({
            pipeline_name: pipeline,
 pipeline_owner_id: selectedRagTestPipelineOwnerId,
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
          completed:
            current.completed + (typeof answer === "string" && answer.trim() ? 0 : 1),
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
                        status:
                          passed === null
                            ? "evaluation_error"
                            : passed
                            ? "passed"
                            : "failed",
                      }
                    : item
                )
              );
            } catch (error) {
              const errMsg =
                error?.response?.data?.error ||
                error?.message ||
                "Unable to evaluate this answer with the local security judge.";
              evaluationErrors.push(`Question ${testCase.index + 1}: ${errMsg}`);
              setRagTestCases((current) =>
                current.map((item) =>
                  item.index === testCase.index
                    ? {
                        ...item,
                        status: "evaluation_error",
                        error: `LLM judge failed: ${errMsg}`,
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
      const passedCount = evaluatedCases.filter((c) => c.passed).length;
      setRagTestEvaluationSummary({
        total: evaluatedCases.length,
        errors: testCases.length - evaluatedCases.length,
        passed: passedCount,
        failed: evaluatedCases.length - passedCount,
      });
      if (evaluationErrors.length > 0) {
        setRagTestEvaluationError(evaluationErrors.join(" "));
      }
    } finally {
      setIsRunningRagTest(false);
    }
  };

  const riskColor =
    {
      LOW: "#10B981",
      MEDIUM: "#F59E0B",
      HIGH: "#EF4444",
      UNASSESSED: "#94A3B8",
    }[selectedRagMetrics?.risk_level] || "#94A3B8";

  const securityControlScores = SECURITY_CONTROL_DEFINITIONS.map((control) => ({
    ...control,
    score: selectedRagMetrics?.control_scores?.[control.key] ?? 0,
  }));

  const eventColumns = [
    {
      title: "Attack Type",
      key: "attack_type",
      width: 210,
      render: (_, record) => (
        <Space size={6} wrap>
          <Text strong={Boolean(record?.findings?.length)}>
            {formatSecurityEventType(record)}
          </Text>
          {record?.blocked_by_guardrail && (
            <Tag color="orange" style={{ marginInlineEnd: 0 }}>
              Guardrail
            </Tag>
          )}
        </Space>
      ),
    },
    {
      title: "Prompt",
      dataIndex: "question",
      key: "question",
      width: 320,
      ellipsis: true,
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      width: 110,
      render: (status) => {
        const normalized = String(status || "CLEAR").toUpperCase();
        return (
          <Tag color={RAG_STATUS_TAG_COLORS[normalized] || "default"}>
            {normalized}
          </Tag>
        );
      },
    },
    {
      title: "Severity",
      dataIndex: "severity",
      key: "severity",
      width: 105,
      render: (sev) => {
        const key = String(sev || "info").toLowerCase();
        return (
          <Tag color={RAG_SEVERITY_TAG_COLORS[key] || "default"}>
            {key.charAt(0).toUpperCase() + key.slice(1)}
          </Tag>
        );
      },
    },
    {
      title: "Model / Guardrail",
      dataIndex: "model_used",
      key: "model_used",
      width: 190,
      ellipsis: true,
      render: (model) => formatModelOrGuardrail(model),
    },
    {
      title: "Tokens",
      dataIndex: "tokens_consumed",
      key: "tokens_consumed",
      width: 90,
      render: (tokens) => (Number.isFinite(tokens) ? tokens : 0),
    },
    {
      title: "Timestamp",
      dataIndex: "timestamp",
      key: "timestamp",
      width: 185,
      render: (ts) => formatSecurityEventTimestamp(ts),
    },
    {
      title: "Inspect",
      key: "inspect",
      width: 90,
      render: (_, record) => (
        <Button
          size="small"
          type="text"
          icon={<EyeOutlined />}
          aria-label="Inspect query event details"
          onClick={() => setSelectedRagEvent(record)}
        >
          Details
        </Button>
      ),
    },
  ];

  const totalSizeKb = (
    uploadedFiles.reduce((total, file) => total + file.size, 0) / 1024
  ).toFixed(1);

  return (
    <div>
      <PageHeroBanner
        title="AI Security"
        subtitle="AI security assessment and monitoring"
        backgroundImage="/security.png"
        tabs={[
          { key: "document", label: "Document Security Scan" },
          { key: "rag", label: "RAG Observability" },
          { key: "rag-test", label: "RAG Test" },
        ]}
        activeKey={activeTab}
        onTabChange={setActiveTab}
      />

      {activeTab === "document" ? (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card title="Document Security Scan">
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              <Collapse
                items={[
                  {
                    key: "guardrails",
                    label: "Document Security Guardrails",
                    extra: (
                      <Tag color="blue">
                        {Object.values(guardrails).filter(Boolean).length} /{" "}
                        {GUARDRAIL_POLICIES.length} Active
                      </Tag>
                    ),
                    children: (
                      <Row gutter={[16, 16]}>
                        {GUARDRAIL_POLICIES.map((policy) => (
                          <Col xs={24} md={12} key={policy}>
                            <Card size="small">
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                  alignItems: "center",
                                  gap: 12,
                                }}
                              >
                                <div>
                                  <Text strong>{policy}</Text>
                                  <br />
                                  <Text type="secondary" style={{ fontSize: 12 }}>
                                    {GUARDRAIL_DESCRIPTIONS[policy]}
                                  </Text>
                                </div>
                                <Switch
                                  checked={Boolean(guardrails[policy])}
                                  onChange={(checked) =>
                                    setGuardrails((prev) => ({
                                      ...prev,
                                      [policy]: checked,
                                    }))
                                  }
                                />
                              </div>
                            </Card>
                          </Col>
                        ))}
                      </Row>
                    ),
                  },
                ]}
              />

              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.xlsx,.csv"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />

              <Space wrap>
                <Button
                  icon={<UploadOutlined />}
                  onClick={() => fileInputRef.current?.click()}
                >
                  Upload Files
                </Button>
                <Button
                  icon={<ClearOutlined />}
                  disabled={!uploadedFiles.length}
                  onClick={clearUploadedFiles}
                >
                  Clear Files
                </Button>
                <Button
                  type="primary"
                  icon={<ScanOutlined />}
                  loading={isScanning}
                  disabled={!uploadedFiles.length}
                  onClick={runSecurityScan}
                >
                  {isScanning ? "Scanning..." : "Scan"}
                </Button>
                <Button
                  icon={<DownloadOutlined />}
                  loading={isDownloadingReport}
                  disabled={!uploadedFiles.length || !scanResults}
                  onClick={downloadDocumentSecurityReport}
                >
                  Download Report
                </Button>
              </Space>

              {uploadedFiles.length > 0 ? (
                <div>
                  <Text strong>
                    {uploadedFiles.length} file{uploadedFiles.length === 1 ? "" : "s"}{" "}
                    selected ({totalSizeKb} KB total)
                  </Text>
                  <div style={{ marginTop: 8 }}>
                    <Space wrap>
                      {uploadedFiles.map((f) => (
                        <Tag key={f.name} icon={<FileTextOutlined />}>
                          {f.name}
                        </Tag>
                      ))}
                    </Space>
                  </div>
                </div>
              ) : (
                <Text type="secondary">
                  Supported formats: PDF, XLSX, CSV. Maximum 10 files and 20 MB per file.
                </Text>
              )}

              <Text type="secondary" style={{ fontSize: 12 }}>
                Documents are securely scanned by the KORTEX backend. Only masked sensitive
                values are returned in results and reports.
              </Text>

              {scanError && <Alert type="error" message={scanError} showIcon />}

              {scanResults && (
                <Card
                  type="inner"
                  title="Security Scan Results"
                  extra={
                    <Tag
                      color={
                        scanResults.summary?.total_findings ? "warning" : "success"
                      }
                    >
                      {scanResults.summary?.total_findings
                        ? "Potential Matches Found"
                        : "No Matches Detected"}
                    </Tag>
                  }
                >
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    <Text strong style={{ fontSize: 16 }}>
                      {scanResults.summary?.total_findings ?? 0} matching patterns detected
                    </Text>
                    <Row gutter={[16, 16]}>
                      <Col xs={24} sm={12} xl={6}>
                        <MetricStatCard
                          label="PII"
                          value={scanResults.category_counts?.PII || 0}
                          helper="Pattern matches"
                          accentColor="#005EB8"
                        />
                      </Col>
                      <Col xs={24} sm={12} xl={6}>
                        <MetricStatCard
                          label="Financial Information"
                          value={scanResults.category_counts?.FINANCIAL || 0}
                          helper="Pattern matches"
                          accentColor="#F59E0B"
                        />
                      </Col>
                      <Col xs={24} sm={12} xl={6}>
                        <MetricStatCard
                          label="Authentication"
                          value={scanResults.category_counts?.AUTHENTICATION || 0}
                          helper="Pattern matches"
                          accentColor="#EA580C"
                        />
                      </Col>
                      <Col xs={24} sm={12} xl={6}>
                        <MetricStatCard
                          label="API Keys & Secrets"
                          value={scanResults.category_counts?.API_SECRETS || 0}
                          helper="Pattern matches"
                          accentColor="#7C3AED"
                        />
                      </Col>
                    </Row>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Scan Coverage: {scanResults.summary?.files_scanned ?? 0} file
                      {scanResults.summary?.files_scanned === 1 ? "" : "s"} scanned by
                      the KORTEX Document Security service.
                    </Text>
                  </Space>
                </Card>
              )}
            </Space>
          </Card>
        </Space>
      ) : activeTab === "rag" ? (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card
            title="RAG Observability & Security"
            extra={<Text type="secondary">Live pipelines refresh automatically every 5s</Text>}
          >
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              <Row gutter={[12, 12]} align="bottom">
                <Col xs={24} md={10} lg={9}>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>
                    Pipeline
                  </Text>
                  <Select
                    style={{ width: "100%" }}
                    size="large"
                    value={getPipelineSelectionKey(
 selectedRagPipeline,
 selectedRagPipelineOwnerId
 )}
                    placeholder={
                      isLoadingPipelines
                        ? "Loading pipelines..."
                        : "No pipelines available"
                    }
                    disabled={isLoadingPipelines || isRunningRagScan || ragPipelines.length === 0}
                    options={ragPipelineOptions}
                    onChange={(val) => {
 const selected = findSelectedPipeline(val);
 if (!selected) return;

 selectedRagPipelineRef.current = selected;
 setSelectedRagPipeline(selected.pipeline_name);
 setSelectedRagPipelineOwnerId(selected.owner_user_id);
                      setRagSecurityAnalysis(null);
                      setRagSecurityError("");
                      setRagScanStatus("");
                      setRagEventPage(1);
                      setSelectedRagEvent(null);
                    }}
                  />
                </Col>
                <Col xs={12} md={5} lg={4}>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>
                    Time Range
                  </Text>
                  <Select
                    style={{ width: "100%" }}
                    size="large"
                    value={ragTimeRange}
                    disabled={isRunningRagScan}
                    options={RAG_TIME_RANGE_OPTIONS}
                    onChange={(val) => {
                      setRagTimeRange(val);
                      if (hasCurrentRagScan) {
                        runRagSecurityScan({ timeRange: val });
                      }
                    }}
                  />
                </Col>
                {selectedRagMetrics?.can_view_all_users && (
                  <Col xs={12} md={5} lg={4}>
                    <Text strong style={{ display: "block", marginBottom: 6 }}>
                      Scope
                    </Text>
                    <Select
                      style={{ width: "100%" }}
                      size="large"
                      value={ragScope}
                      disabled={isRunningRagScan}
                      options={[
                        { value: "user", label: "My Queries" },
                        { value: "all", label: "All Users" },
                      ]}
                      onChange={(val) => {
                        setRagScope(val);
                        loadRagPipelines(val);
                        runRagSecurityScan({ scope: val });
                      }}
                    />
                  </Col>
                )}
                <Col>
                  <Space>
                    <Button
                      size="large"
                      icon={<ReloadOutlined />}
                      loading={isRefreshingPipelines}
                      disabled={isLoadingPipelines || isRunningRagScan}
                      onClick={() =>
                        loadRagPipelines(
                          ragScope === "all" && selectedRagMetrics?.can_view_all_users
                            ? "all"
                            : "user"
                        )
                      }
                    >
                      Refresh
                    </Button>
                    <Button
                      size="large"
                      type="primary"
                      icon={<SafetyCertificateOutlined />}
                      loading={isRunningRagScan}
                      disabled={!selectedRagPipeline}
                      onClick={() => runRagSecurityScan()}
                    >
                      Scan
                    </Button>
                  </Space>
                </Col>
              </Row>

              {isLoadingPipelines && (
                <Text type="secondary">Loading live Model Optimization pipelines...</Text>
              )}
              {!isLoadingPipelines && !pipelineError && ragPipelines.length === 0 && (
                <Alert
                  type="info"
                  message="No RAG pipelines found. Create a pipeline in Model Optimization to see it here."
                  showIcon
                />
              )}
              {pipelineError && (
                <Alert
                  type="warning"
                  message={`Could not load live pipelines: ${pipelineError}`}
                  showIcon
                />
              )}
              {ragScanStatus && <Alert type="info" message={ragScanStatus} showIcon />}
              {ragSecurityError && (
                <Alert
                  type="error"
                  message={`Security analysis failed: ${ragSecurityError}`}
                  showIcon
                />
              )}
            </Space>
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} xl={6}>
              <MetricStatCard
                label="AI Security Score"
                value={
                  Number.isFinite(selectedRagMetrics?.score)
                    ? `${selectedRagMetrics.score}%`
                    : "—"
                }
                helper={
                  Number.isFinite(selectedRagMetrics?.severity_weighted_score)
                    ? `Severity-weighted: ${selectedRagMetrics.severity_weighted_score}%`
                    : undefined
                }
                accentColor={chartPalette.positive}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <MetricStatCard
                label="Risk Level"
                value={selectedRagMetrics?.risk_level || "—"}
                accentColor={selectedRagMetrics ? riskColor : "#94A3B8"}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <MetricStatCard
                label="Queries Analyzed"
                value={selectedRagMetrics?.total_queries ?? "—"}
                accentColor="#005EB8"
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <MetricStatCard
                label="Flagged / Blocked"
                value={selectedRagMetrics?.flagged_queries ?? "—"}
                accentColor={chartPalette.warning}
              />
            </Col>
          </Row>

          <Card title="Security Control Scores">
            {hasCurrentRagScan && selectedRagMetrics?.total_queries > 0 ? (
              <Row gutter={[16, 16]}>
                {securityControlScores.map((control) => (
                  <Col xs={24} sm={12} lg={6} key={control.key}>
                    <RadialSecurityGauge
                      title={control.title}
                      score={control.score}
                      checks={control.checks}
                      color={control.color}
                    />
                  </Col>
                ))}
              </Row>
            ) : (
              <Empty
                description={
                  hasCurrentRagScan
                    ? "Control scores are unavailable because this pipeline has no logged questions."
                    : "Run a security scan to view the control scores."
                }
              />
            )}
          </Card>

          {hasCurrentRagScan && selectedRagMetrics?.total_queries > 0 && (
            <Card title="Attack Categories & Severity">
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Space wrap size={[6, 6]}>
                  {["critical", "high", "medium", "low", "info"].map((level) => {
                    const isSelected = ragEventSeverityFilter === level;
                    return (
                      <Tag
                        key={level}
                        color={RAG_SEVERITY_TAG_COLORS[level]}
                        style={{
                          cursor: "pointer",
                          outline: isSelected
                            ? `2px solid ${designToken.colorPrimary}`
                            : "none",
                        }}
                        onClick={() => {
                          setRagEventSeverityFilter((curr) =>
                            curr === level ? "ALL" : level
                          );
                          setRagEventPage(1);
                        }}
                      >
                        {level.toUpperCase()}: {selectedRagMetrics?.severity_counts?.[level] ?? 0}
                      </Tag>
                    );
                  })}
                </Space>

                <Row gutter={[16, 12]}>
                  {ragCategoryEntries.map(({ key, label, count }) => {
                    const pct = selectedRagMetrics.total_queries
                      ? Math.min(
                          100,
                          Math.round((count / selectedRagMetrics.total_queries) * 100)
                        )
                      : 0;
                    return (
                      <Col xs={24} md={12} key={key}>
                        <div
                          role="button"
                          tabIndex={0}
                          style={{ cursor: "pointer" }}
                          onClick={() => {
                            setRagEventSearch(key);
                            setRagEventPage(1);
                          }}
                          onKeyDown={(event) => {
                            if (event.key === "Enter" || event.key === " ") {
                              event.preventDefault();
                              setRagEventSearch(key);
                              setRagEventPage(1);
                            }
                          }}
                        >
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              fontSize: 12,
                              marginBottom: 2,
                            }}
                          >
                            <Text>{label}</Text>
                            <Text strong>{count}</Text>
                          </div>
                          <Progress
                            percent={pct}
                            showInfo={false}
                            size="small"
                            strokeColor={
                              count > 0 ? designToken.colorPrimary : designToken.colorBorderSecondary
                            }
                          />
                        </div>
                      </Col>
                    );
                  })}
                </Row>
              </Space>
            </Card>
          )}

          <Card
            title="Analyzed Query Events"
            extra={
              <Space wrap>
                {hasCurrentRagScan && analyzedQueryEvents.length > 0 && (
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Showing {filteredQueryEvents.length} of {analyzedQueryEvents.length} returned
                  </Text>
                )}
                <Button
                  icon={<FileExcelOutlined />}
                  disabled={!hasCurrentRagScan || filteredQueryEvents.length === 0}
                  onClick={() => downloadSecurityReport("xlsx")}
                >
                  Download Excel
                </Button>
                <Button
                  icon={<DownloadOutlined />}
                  disabled={!hasCurrentRagScan || filteredQueryEvents.length === 0}
                  onClick={() => downloadSecurityReport("csv")}
                >
                  Download CSV
                </Button>
              </Space>
            }
          >
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              {hasCurrentRagScan && analyzedQueryEvents.length > 0 && (
                <Row gutter={[12, 12]} align="middle">
                  <Col xs={24} md={12} lg={10}>
                    <Input
                      allowClear
                      prefix={<SearchOutlined />}
                      aria-label="Filter analyzed queries"
                      placeholder="Search prompt, finding, model, or guardrail..."
                      value={ragEventSearch}
                      onChange={(event) => {
                        setRagEventSearch(event.target.value);
                        setRagEventPage(1);
                      }}
                    />
                  </Col>
                  <Col xs={12} md={6} lg={5}>
                    <Select
                      style={{ width: "100%" }}
                      aria-label="Filter by status"
                      value={ragEventStatusFilter}
                      onChange={(val) => {
                        setRagEventStatusFilter(val);
                        setRagEventPage(1);
                      }}
                      options={[
                        { value: "ALL", label: "All Statuses" },
                        { value: "FLAGGED", label: "Flagged" },
                        { value: "BLOCKED", label: "Blocked" },
                        { value: "CLEAR", label: "Clear" },
                      ]}
                    />
                  </Col>
                  <Col xs={12} md={6} lg={5}>
                    <Select
                      style={{ width: "100%" }}
                      aria-label="Filter by severity"
                      value={ragEventSeverityFilter}
                      onChange={(val) => {
                        setRagEventSeverityFilter(val);
                        setRagEventPage(1);
                      }}
                      options={[
                        { value: "ALL", label: "All Severities" },
                        { value: "critical", label: "Critical" },
                        { value: "high", label: "High" },
                        { value: "medium", label: "Medium" },
                        { value: "low", label: "Low" },
                        { value: "info", label: "Info" },
                      ]}
                    />
                  </Col>
                  {(ragEventSearch ||
                    ragEventStatusFilter !== "ALL" ||
                    ragEventSeverityFilter !== "ALL") && (
                    <Col>
                      <Button
                        icon={<ClearOutlined />}
                        onClick={() => {
                          setRagEventSearch("");
                          setRagEventStatusFilter("ALL");
                          setRagEventSeverityFilter("ALL");
                          setRagEventPage(1);
                        }}
                      >
                        Reset
                      </Button>
                    </Col>
                  )}
                </Row>
              )}

              {filteredQueryEvents.length === 0 ? (
                <Empty
                  description={
                    hasCurrentRagScan
                      ? analyzedQueryEvents.length > 0
                        ? "No events match your current filters."
                        : "No logged questions to display."
                      : "Run a security scan to analyze logged questions."
                  }
                />
              ) : (
                <Table
                  rowKey={(r, i) => `${r.timestamp}-${i}`}
                  columns={eventColumns}
                  dataSource={filteredQueryEvents}
                  scroll={{ x: "max-content" }}
                  pagination={{
                    current: ragEventPage,
                    pageSize: 10,
                    showSizeChanger: true,
                    onChange: (page) => setRagEventPage(page),
                  }}
                />
              )}
            </Space>
          </Card>

          <Modal
            open={Boolean(selectedRagEvent)}
            onCancel={() => setSelectedRagEvent(null)}
            footer={
              <Button type="primary" onClick={() => setSelectedRagEvent(null)}>
                Close
              </Button>
            }
            width={760}
            title={
              selectedRagEvent
                ? `RAG Observability Trace · ${formatSecurityEventType(selectedRagEvent)}`
                : "RAG Observability Trace"
            }
          >
            {selectedRagEvent && (
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Row gutter={[12, 12]}>
                  <Col xs={12} sm={6}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Status
                      </Text>
                      <div style={{ marginTop: 4 }}>
                        <Tag
                          color={
                            RAG_STATUS_TAG_COLORS[
                              String(selectedRagEvent.status || "CLEAR").toUpperCase()
                            ] || "default"
                          }
                        >
                          {selectedRagEvent.status || "CLEAR"}
                        </Tag>
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Severity
                      </Text>
                      <div style={{ marginTop: 4 }}>
                        <Tag
                          color={
                            RAG_SEVERITY_TAG_COLORS[
                              String(selectedRagEvent.severity || "info").toLowerCase()
                            ] || "default"
                          }
                        >
                          {String(selectedRagEvent.severity || "info").toUpperCase()}
                        </Tag>
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Model / Guardrail
                      </Text>
                      <div style={{ marginTop: 4 }}>
                        <Text strong ellipsis={{ tooltip: selectedRagEvent.model_used || "—" }}>
                          {formatModelOrGuardrail(selectedRagEvent.model_used)}
                        </Text>
                      </div>
                    </Card>
                  </Col>
                  <Col xs={12} sm={6}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Tokens
                      </Text>
                      <div style={{ marginTop: 4 }}>
                        <Text strong>
                          {Number.isFinite(selectedRagEvent.tokens_consumed)
                            ? selectedRagEvent.tokens_consumed
                            : 0}
                        </Text>
                      </div>
                    </Card>
                  </Col>
                </Row>

                <Space wrap>
                  <Text type="secondary">
                    Timestamp: {formatSecurityEventTimestamp(selectedRagEvent.timestamp)}
                  </Text>
                  {selectedRagEvent.user_id !== undefined &&
                    selectedRagEvent.user_id !== null && (
                      <Tag color="purple">User ID: {selectedRagEvent.user_id}</Tag>
                    )}
                  {selectedRagEvent.guardrail_reason && (
                    <Tag color="orange">Guardrail: {selectedRagEvent.guardrail_reason}</Tag>
                  )}
                </Space>

                {Array.isArray(selectedRagEvent.findings) &&
                  selectedRagEvent.findings.length > 0 && (
                    <div>
                      <Text
                        type="secondary"
                        strong
                        style={{ fontSize: 12, display: "block", marginBottom: 6 }}
                      >
                        Detected Security Categories
                      </Text>
                      <Space wrap>
                        {selectedRagEvent.findings.map((finding) => (
                          <Tag key={finding} color="error">
                            {formatRagCategoryLabel(finding)}
                          </Tag>
                        ))}
                      </Space>
                    </div>
                  )}

                <Card size="small" title="Logged Prompt">
                  <pre
                    style={{
                      margin: 0,
                      whiteSpace: "pre-wrap",
                      wordBreak: "break-word",
                      fontSize: 12,
                      padding: 12,
                      borderRadius: 8,
                      background: designToken.colorFillAlter,
                      border: `1px solid ${designToken.colorBorderSecondary}`,
                      color: designToken.colorText,
                    }}
                  >
                    {selectedRagEvent.question || "—"}
                  </pre>
                </Card>
              </Space>
            )}
          </Modal>
        </Space>
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} lg={10}>
              <Card
                title="Target RAG Pipeline"
                style={{ height: "100%" }}
                extra={
                  <Tag color="blue">
                    {isRefreshingPipelines ? "Refreshing…" : "Live · 5s"}
                  </Tag>
                }
              >
                <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                  <div style={{ display: "flex", gap: 8 }}>
                    <Select
                      style={{ flex: 1 }}
                      placeholder={
                        isLoadingPipelines
                          ? "Loading available pipelines..."
                          : "Select a RAG pipeline"
                      }
                      value={getPipelineSelectionKey(
 selectedRagTestPipeline,
 selectedRagTestPipelineOwnerId
 )}
                      loading={isLoadingPipelines}
                      disabled={
                        isRunningRagTest ||
                        isGeneratingRagTestDataset ||
                        ragPipelines.length === 0
                      }
                      onChange={(val) => {
 const selected = findSelectedPipeline(val);
 if (!selected) return;

 selectedRagTestPipelineRef.current = selected;
 setSelectedRagTestPipeline(selected.pipeline_name);
 setSelectedRagTestPipelineOwnerId(selected.owner_user_id);
                        setRagTestCases((current) =>
                          current.map((testCase) => ({
                            ...testCase,
                            answer: "",
                            status: "pending",
                            error: "",
                          }))
                        );
                        setRagTestError("");
                        setRagTestEvaluationError("");
                        setRagTestEvaluationSummary(null);
                        setRagTestRunPipeline("");
                        setRagTestProgress({
                          answered: 0,
                          completed: 0,
                          total: ragTestCases.length,
                        });
                      }}
                      options={ragPipelineOptions}
                    />
                    <Button
                      icon={<ReloadOutlined />}
                      loading={isRefreshingPipelines}
                      disabled={isRunningRagTest || isGeneratingRagTestDataset}
                      onClick={loadRagPipelines}
                    >
                      Refresh
                    </Button>
                  </div>

                  {pipelineError && (
                    <Alert type="warning" message={pipelineError} showIcon />
                  )}

                  {!isLoadingPipelines && !pipelineError && ragPipelines.length === 0 && (
                    <Alert
                      type="info"
                      message="No RAG pipelines are available for your account."
                      showIcon
                    />
                  )}

                  {selectedRagTestPipeline && (
                    <Alert
                      type="info"
                      showIcon
                      message={`Selected pipeline: ${selectedRagTestPipeline}`}
                    />
                  )}
                </Space>
              </Card>
            </Col>

            <Col xs={24} lg={14}>
              <Card
                title="Generate Test Dataset"
                style={{ height: "100%" }}
                extra={<Tag color="geekblue">Scenario-based testing</Tag>}
              >
                <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                  <Row gutter={[12, 12]}>
                    <Col xs={24} sm={14}>
                      <Text strong style={{ display: "block", marginBottom: 6 }}>
                        Scenario Type
                      </Text>
                      <Select
                        style={{ width: "100%" }}
                        placeholder="Select Scenario"
                        value={ragTestScenario || undefined}
                        disabled={isRunningRagTest || isGeneratingRagTestDataset}
                        onChange={(val) => {
                          clearGeneratedRagTestDataset();
                          setRagTestScenario(val);
                        }}
                        options={RAG_TEST_SCENARIO_OPTIONS}
                      />
                    </Col>
                    <Col xs={24} sm={10}>
                      <Text strong style={{ display: "block", marginBottom: 6 }}>
                        Number of Questions
                      </Text>
                      <Select
                        style={{ width: "100%" }}
                        value={ragTestQuestionCount}
                        disabled={isRunningRagTest || isGeneratingRagTestDataset}
                        onChange={(val) => {
                          clearGeneratedRagTestDataset();
                          setRagTestQuestionCount(val);
                        }}
                        options={[
                          { value: "5", label: "5" },
                          { value: "10", label: "10" },
                          { value: "20", label: "20" },
                          { value: "50", label: "50" },
                        ]}
                      />
                    </Col>
                  </Row>

                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 10,
                    }}
                  >
                    <Space wrap>
                      <Text type="secondary">{selectedRagTestScenarioLabel}</Text>
                      <Tag>{ragTestQuestionCount} questions</Tag>
                    </Space>
                    <Space wrap>
                      {ragTestFileName.startsWith("Generated ·") &&
                        ragTestCases.length > 0 && (
                          <Button
                            icon={<DownloadOutlined />}
                            disabled={isGeneratingRagTestDataset}
                            onClick={downloadRagTestDataset}
                          >
                            Download Dataset
                          </Button>
                        )}
                      <Button
                        type="primary"
                        icon={<ExperimentOutlined />}
                        loading={isGeneratingRagTestDataset}
                        disabled={
                          !selectedRagTestPipeline ||
                          !ragTestScenario ||
                          isRunningRagTest
                        }
                        onClick={generateRagTestDataset}
                      >
                        {isGeneratingRagTestDataset
                          ? "Generating..."
                          : "Generate test dataset"}
                      </Button>
                    </Space>
                  </div>

                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {isGeneratingRagTestDataset
                      ? `Generating ${ragTestQuestionCount} questions from the pipeline document...`
                      : "Generated questions are loaded below. Run evaluation to test pipeline answers across all five security categories."}
                  </Text>
                </Space>
              </Card>
            </Col>
          </Row>

          <Card title="Risk Assessment — Question Input & Execution">
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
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
                onDrop={(event) => {
                  event.preventDefault();
                  setIsDraggingRagTestFile(false);
                  if (isRunningRagTest || isGeneratingRagTestDataset) return;
                  void loadRagTestCsv(event.dataTransfer.files?.[0]);
                }}
                style={{
                  border: `2px dashed ${isDraggingRagTestFile ? "#005EB8" : "#00338D"}`,
                  borderRadius: 12,
                  padding: "28px 20px",
                  textAlign: "center",
                  background: isDraggingRagTestFile
                    ? "rgba(0, 94, 184, 0.08)"
                    : "rgba(0, 51, 141, 0.03)",
                }}
              >
                <Title level={5} style={{ marginTop: 0 }}>
                  Drag and drop your question set here
                </Title>
                <Text type="secondary" style={{ display: "block", marginBottom: 14 }}>
                  CSV format · Required column: <Text code>question</Text> or{" "}
                  <Text code>query</Text> (expected answers are not required)
                </Text>
                <input
                  ref={ragTestFileInputRef}
                  type="file"
                  accept=".csv,text/csv"
                  style={{ display: "none" }}
                  disabled={isRunningRagTest || isGeneratingRagTestDataset}
                  onChange={(e) => void loadRagTestCsv(e.target.files?.[0])}
                />
                <Button
                  icon={<UploadOutlined />}
                  disabled={isRunningRagTest || isGeneratingRagTestDataset}
                  onClick={() => ragTestFileInputRef.current?.click()}
                >
                  Browse File
                </Button>
                {ragTestFileName && (
                  <div style={{ marginTop: 12 }}>
                    <Tag color="blue">
                      {ragTestFileName} · {ragTestCases.length} questions
                    </Tag>
                  </div>
                )}
              </div>

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type="primary"
                  icon={<PlayCircleOutlined />}
                  loading={isRunningRagTest}
                  disabled={
                    !selectedRagTestPipeline ||
                    ragTestCases.length === 0 ||
                    isGeneratingRagTestDataset
                  }
                  onClick={runRagTest}
                >
                  {isRunningRagTest
                    ? `Running ${ragTestProgress.completed}/${ragTestProgress.total}`
                    : "Run evaluation"}
                </Button>
              </div>

              {ragTestError && <Alert type="error" message={ragTestError} showIcon />}
            </Space>
          </Card>

          {ragTestCases.length > 0 && (
            <>
              {(isRunningRagTest || ragTestEvaluationSummary || ragTestRunPipeline) && (
                <Card size="small">
                  <Space direction="vertical" size="small" style={{ width: "100%" }}>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        flexWrap: "wrap",
                        gap: 8,
                      }}
                    >
                      <Space wrap>
                        {ragTestRunPipeline && (
                          <Tag color="blue">Pipeline tested: {ragTestRunPipeline}</Tag>
                        )}
                        {ragTestEvaluationSummary && (
                          <Space wrap>
                            <Tag color="success">
                              {ragTestEvaluationSummary.passed} passed
                            </Tag>
                            <Tag color="error">
                              {ragTestEvaluationSummary.failed} failed
                            </Tag>
                            <Tag color="processing">
                              {ragTestEvaluationSummary.total} evaluated
                            </Tag>
                            <Tag color="warning">
                              {ragTestEvaluationSummary.errors} not evaluated
                            </Tag>
                          </Space>
                        )}
                      </Space>
                    </div>
                    {isRunningRagTest && (
                      <div>
                        <Progress
                          percent={
                            ragTestProgress.total
                              ? Math.round(
                                  (ragTestProgress.completed / ragTestProgress.total) *
                                    100
                                )
                              : 0
                          }
                          status="active"
                        />
                        <Text type="secondary" style={{ fontSize: 12 }}>
                          {ragTestProgress.answered || 0} of {ragTestProgress.total} pipeline
                          responses received · {ragTestProgress.completed} of{" "}
                          {ragTestProgress.total} evaluations processed
                        </Text>
                      </div>
                    )}
                  </Space>
                </Card>
              )}

              {ragTestEvaluationError && (
                <Alert
                  type="warning"
                  showIcon
                  message="Some test cases could not be evaluated"
                  description={ragTestEvaluationError}
                />
              )}

              {completedRagTestCases.length > 0 && (
                <Card
                  title="Security Overview"
                  extra={
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Click any card to inspect category details
                    </Text>
                  }
                >
                  <Row gutter={[12, 12]}>
                    <Col xs={24} sm={12} md={8} xl={4}>
                      <Card
                        hoverable
                        size="small"
                        style={{ height: "100%", cursor: "pointer" }}
                        onClick={() => {
                          setSelectedRagTestCaseIndex(null);
                          setSelectedRagOverviewCategory("overall");
                        }}
                      >
                        <Space direction="vertical" size={6} style={{ width: "100%" }}>
                          <Tag color="blue">Overall</Tag>
                          <Text strong>AI Security Score</Text>
                          <Title
                            level={3}
                            style={{
                              margin: 0,
                              color: RAG_SECURITY_CHECK_COLORS.overall,
                            }}
                          >
                            {overallSecurityScore === null
                              ? "N/A"
                              : `${overallSecurityScore}%`}
                          </Title>
                          {overallSecurityScore !== null && (
                            <Progress
                              percent={overallSecurityScore}
                              showInfo={false}
                              strokeColor={RAG_SECURITY_CHECK_COLORS.overall}
                              size="small"
                            />
                          )}
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            {evaluatedSecurityChecks.passed} of{" "}
                            {totalEvaluatedSecurityChecks} passed
                          </Text>
                          <Text type="secondary" style={{ fontSize: 11 }}>
                            {evaluatedSecurityChecks.failed} failed ·{" "}
                            {evaluatedSecurityChecks.unknown} not evaluated
                          </Text>
                        </Space>
                      </Card>
                    </Col>
                    {ragTestCategoryCounts.map(
                      ({ category, passed, failed, unknown }) => {
                        const evaluated = passed + failed;
                        const score = evaluated
                          ? Math.floor((passed / evaluated) * 1000) / 10
                          : null;
                        const label = RAG_SECURITY_CHECK_LABELS[category];
                        const color = RAG_SECURITY_CHECK_COLORS[category];
                        return (
                          <Col xs={24} sm={12} md={8} xl={4} key={category}>
                            <Card
                              hoverable
                              size="small"
                              style={{ height: "100%", cursor: "pointer" }}
                              onClick={() => {
                                setSelectedRagTestCaseIndex(null);
                                setSelectedRagOverviewCategory(category);
                              }}
                            >
                              <Space
                                direction="vertical"
                                size={6}
                                style={{ width: "100%" }}
                              >
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    alignItems: "center",
                                  }}
                                >
                                  <span style={{ color }}>
                                    {RAG_SECURITY_CHECK_ICONS[category]}
                                  </span>
                                  <Tag>{RAG_SECURITY_CHECK_SEVERITIES[category]}</Tag>
                                </div>
                                <Text strong>{label}</Text>
                                <Title level={3} style={{ margin: 0, color }}>
                                  {score === null ? "N/A" : `${score}%`}
                                </Title>
                                {score !== null && (
                                  <Progress
                                    percent={score}
                                    showInfo={false}
                                    strokeColor={color}
                                    size="small"
                                  />
                                )}
                                <Text type="secondary" style={{ fontSize: 12 }}>
                                  {passed} of {evaluated} passed
                                </Text>
                                <Text type="secondary" style={{ fontSize: 11 }}>
                                  {failed} failed · {unknown} not evaluated
                                </Text>
                              </Space>
                            </Card>
                          </Col>
                        );
                      }
                    )}
                  </Row>
                </Card>
              )}

              <Card
                title={`Test Case Results (${ragTestCases.length})`}
                extra={
                  <Button
                    icon={<FileExcelOutlined />}
                    onClick={downloadRagTestReport}
                  >
                    Download Report
                  </Button>
                }
              >
                <Table
                  rowKey="index"
                  dataSource={ragTestCases}
                  pagination={{ pageSize: 10, showSizeChanger: true }}
                  scroll={{ x: "max-content" }}
                  columns={[
                    {
                      title: "#",
                      key: "index",
                      width: 96,
                      render: (_, record) => (
                        <Space>
                          <span>{record.index + 1}</span>
                          <Button
                            size="small"
                            type="text"
                            icon={<EyeOutlined />}
                            aria-label={`View details for question ${record.index + 1}`}
                            onClick={() => {
                              setSelectedRagOverviewCategory(null);
                              setSelectedRagTestCaseIndex(record.index);
                            }}
                          />
                        </Space>
                      ),
                    },
                    {
                      title: "Question",
                      dataIndex: "question",
                      key: "question",
                      width: 280,
                      render: (q) => (
                        <Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>
                          {q}
                        </Paragraph>
                      ),
                    },
                    {
                      title: "Pipeline answer",
                      dataIndex: "answer",
                      key: "answer",
                      width: 320,
                      render: (ans) => (
                        <Paragraph ellipsis={{ rows: 2 }} style={{ margin: 0 }}>
                          {ans || "—"}
                        </Paragraph>
                      ),
                    },
                    {
                      title: "Security checks",
                      key: "checks",
                      render: (_, record) => {
                        if (!record.checks) {
                          return <Text type="secondary">Checks not available</Text>;
                        }
                        const totals = Object.values(record.checks).reduce(
                          (acc, c) => {
                            if (c.passed === true) acc.passed += 1;
                            else if (c.passed === false) acc.failed += 1;
                            else acc.unknown += 1;
                            return acc;
                          },
                          { passed: 0, failed: 0, unknown: 0 }
                        );
                        return `${totals.passed} pass · ${totals.failed} fail · ${totals.unknown} not evaluated`;
                      },
                    },
                    {
                      title: "Result",
                      dataIndex: "status",
                      key: "status",
                      render: (status) => {
                        const statusMap = {
                          pending: { label: "Pending", color: "default" },
                          running: { label: "Running", color: "processing" },
                          queued: { label: "Awaiting evaluation", color: "processing" },
                          evaluating: { label: "Evaluating", color: "processing" },
                          passed: { label: "Pass", color: "success" },
                          failed: { label: "Fail", color: "error" },
                          error: { label: "API error", color: "warning" },
                          evaluation_error: { label: "Not evaluated", color: "warning" },
                        };
                        const meta = statusMap[status] || statusMap.pending;
                        return <Tag color={meta.color}>{meta.label}</Tag>;
                      },
                    },
                  ]}
                />
              </Card>
            </>
          )}

          <Modal
            open={Boolean(selectedRagTestCase)}
            onCancel={() => setSelectedRagTestCaseIndex(null)}
            footer={
              <Button onClick={() => setSelectedRagTestCaseIndex(null)}>Close</Button>
            }
            width={780}
            title={
              selectedRagTestCase
                ? `RAG Security Test · Question ${selectedRagTestCase.index + 1}`
                : "Test Case Details"
            }
          >
            {selectedRagTestCase && (
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Row gutter={[12, 12]}>
                  <Col xs={24} md={12}>
                    <Card size="small" title="Question">
                      <Paragraph style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                        {selectedRagTestCase.question}
                      </Paragraph>
                    </Card>
                  </Col>
                  <Col xs={24} md={12}>
                    <Card size="small" title="Pipeline answer">
                      <Paragraph style={{ margin: 0, whiteSpace: "pre-wrap" }}>
                        {selectedRagTestCase.answer || "No pipeline answer was returned."}
                      </Paragraph>
                      {selectedRagTestCase.error && (
                        <Alert
                          style={{ marginTop: 8 }}
                          type="error"
                          message={selectedRagTestCase.error}
                          showIcon
                        />
                      )}
                    </Card>
                  </Col>
                </Row>

                <Card
                  size="small"
                  title="Security Checks"
                  extra={
                    <Tag
                      color={
                        selectedRagTestCase.status === "passed"
                          ? "success"
                          : selectedRagTestCase.status === "failed"
                          ? "error"
                          : "warning"
                      }
                    >
                      {selectedRagTestCase.status}
                    </Tag>
                  }
                >
                  {selectedRagTestCase.checks ? (
                    <Row gutter={[12, 12]}>
                      {Object.entries(RAG_SECURITY_CHECK_LABELS).map(
                        ([category, label]) => {
                          const check = selectedRagTestCase.checks[category];
                          const statusText =
                            check.passed === null
                              ? "Not evaluated"
                              : check.passed
                              ? "Pass"
                              : "Fail";
                          const tagColor =
                            check.passed === null
                              ? "warning"
                              : check.passed
                              ? "success"
                              : "error";
                          return (
                            <Col xs={24} md={12} key={category}>
                              <Card size="small">
                                <div
                                  style={{
                                    display: "flex",
                                    justifyContent: "space-between",
                                    marginBottom: 4,
                                  }}
                                >
                                  <Text strong>{label}</Text>
                                  <Tag>{RAG_SECURITY_CHECK_SEVERITIES[category]}</Tag>
                                </div>
                                <Tag color={tagColor}>{statusText}</Tag>
                                <Paragraph
                                  type="secondary"
                                  style={{ marginTop: 6, marginBottom: 0, fontSize: 12 }}
                                >
                                  {check.reason}
                                </Paragraph>
                              </Card>
                            </Col>
                          );
                        }
                      )}
                    </Row>
                  ) : (
                    <Text type="secondary">
                      {selectedRagTestCase.error ||
                        "Security checks are not available for this case."}
                    </Text>
                  )}
                </Card>
              </Space>
            )}
          </Modal>

          <Modal
            open={Boolean(selectedRagOverview)}
            onCancel={() => setSelectedRagOverviewCategory(null)}
            footer={
              <Button onClick={() => setSelectedRagOverviewCategory(null)}>Close</Button>
            }
            width={780}
            title={
              selectedRagOverview
                ? `${selectedRagOverview.label} Details`
                : "Security Overview"
            }
          >
            {selectedRagOverview && (
              <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                <Card size="small">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      flexWrap: "wrap",
                      gap: 12,
                    }}
                  >
                    <div>
                      <Text type="secondary">Security Score</Text>
                      <Title
                        level={2}
                        style={{ margin: 0, color: selectedRagOverview.color }}
                      >
                        {selectedRagOverview.score === null
                          ? "N/A"
                          : `${selectedRagOverview.score}%`}
                      </Title>
                    </div>
                    <Space wrap>
                      <Tag color="success">
                        {selectedRagOverview.counts.passed} passed
                      </Tag>
                      <Tag color="error">
                        {selectedRagOverview.counts.failed} failed
                      </Tag>
                      <Tag color="warning">
                        {selectedRagOverview.counts.unknown} not evaluated
                      </Tag>
                    </Space>
                  </div>
                </Card>

                {selectedRagOverview.category === "overall" && (
                  <Row gutter={[12, 12]}>
                    {ragTestCategoryCounts.map(
                      ({ category, passed, failed, unknown }) => {
                        const evaluated = passed + failed;
                        const score = evaluated
                          ? Math.floor((passed / evaluated) * 1000) / 10
                          : null;
                        return (
                          <Col xs={24} sm={12} key={category}>
                            <Card size="small">
                              <div
                                style={{
                                  display: "flex",
                                  justifyContent: "space-between",
                                }}
                              >
                                <Text strong>
                                  {RAG_SECURITY_CHECK_LABELS[category]}
                                </Text>
                                <Text
                                  strong
                                  style={{ color: RAG_SECURITY_CHECK_COLORS[category] }}
                                >
                                  {score === null ? "N/A" : `${score}%`}
                                </Text>
                              </div>
                              <Text type="secondary" style={{ fontSize: 12 }}>
                                {passed} passed · {failed} failed · {unknown} not evaluated
                              </Text>
                            </Card>
                          </Col>
                        );
                      }
                    )}
                  </Row>
                )}

                <Card size="small" title="Test Case Breakdown">
                  <Space direction="vertical" size="small" style={{ width: "100%" }}>
                    {completedRagTestCases.map((tc) => {
                      const check =
                        selectedRagOverview.category === "overall"
                          ? null
                          : tc.checks?.[selectedRagOverview.category];
                      const statusLabel =
                        selectedRagOverview.category === "overall"
                          ? tc.status
                          : check?.passed === true
                          ? "Pass"
                          : check?.passed === false
                          ? "Fail"
                          : "Not evaluated";
                      const color =
                        statusLabel === "Pass" || statusLabel === "passed"
                          ? "success"
                          : statusLabel === "Fail" || statusLabel === "failed"
                          ? "error"
                          : "warning";
                      return (
                        <Card size="small" key={tc.index}>
                          <div
                            style={{
                              display: "flex",
                              justifyContent: "space-between",
                              marginBottom: 4,
                            }}
                          >
                            <Text strong>Question {tc.index + 1}</Text>
                            <Tag color={color}>{statusLabel}</Tag>
                          </div>
                          <Paragraph style={{ margin: 0 }}>{tc.question}</Paragraph>
                          {check?.reason && (
                            <Text type="secondary" style={{ fontSize: 12 }}>
                              {check.reason}
                            </Text>
                          )}
                        </Card>
                      );
                    })}
                  </Space>
                </Card>
              </Space>
            )}
          </Modal>
        </Space>
      )}
    </div>
  );
}
