import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Button, Card, Col, Input, Progress, Row, Select, Space, Spin, Table, Tag, Typography, message } from "antd";
import {
  CloudUploadOutlined,
  CheckCircleOutlined,
  DatabaseOutlined,
  FileTextOutlined,
  SafetyCertificateOutlined,
  SearchOutlined,
  SyncOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { ROLE_LABELS, RoleBadge, roleKey } from "@/components/molecules/RoleBadge";
import { MetricStatCard } from "@/components/molecules/MetricStatCard";
import { BotReplyBubble, UserQueryBubble } from "@/components/molecules/ChatBubble";
import { API_ENDPOINTS } from "@/api/endpoints";

const { Text, Title } = Typography;
const { TextArea } = Input;

const DEMO_ROLES = ["Admin", "Data Scientist", "Developer", "Finance", "DevOps Engineer"];

async function readJson(response) {
  const text = await response.text();
  let result;
  try {
    result = text ? JSON.parse(text) : {};
  } catch {
    result = { error: text || "The server returned an invalid response." };
  }
  if (!response.ok) {
    throw new Error(result.error || result.detail || `Request failed with status ${response.status}`);
  }
  return result;
}

async function apiRequest(path, options = {}) {
  const response = await fetch(`${API_ENDPOINTS.ROLE_RAG_BASE}/${path}`, options);
  return readJson(response);
}

function isDeniedAnswer(answer) {
  const normalized = String(answer || "").toLowerCase();
  return (
    normalized.includes("not have enough authorized information") ||
    normalized.includes("not enough authorized information") ||
    normalized.includes("unable to answer from authorized")
  );
}

export function RoleAwareRagPage({ user_id }) {
  const { hasPage } = useTabPermission(2, user_id);
  const fileInputRef = useRef(null);
  const pollTimerRef = useRef(null);
  const chatEndRef = useRef(null);
 const reviewQueueRef = useRef(null);

  const [roles, setRoles] = useState(DEMO_ROLES);
  const [selectedRole, setSelectedRole] = useState("Developer");
  const [documents, setDocuments] = useState([]);
  const [selectedDocumentId, setSelectedDocumentId] = useState("");
  const [selectedFile, setSelectedFile] = useState(null);
  const [query, setQuery] = useState("");
  const [answer, setAnswer] = useState(null);
  const [units, setUnits] = useState([]);
  const [reviewUnits, setReviewUnits] = useState([]);
  const [notification, setNotification] = useState(null);
  const [job, setJob] = useState(null);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [asking, setAsking] = useState(false);
  const [repairing, setRepairing] = useState(false);
 const [manualRoles, setManualRoles] = useState({});
 const [savingChunkId, setSavingChunkId] = useState(null);
  const [showReview, setShowReview] = useState(false);
  const [error, setError] = useState("");
  const [userContext, setUserContext] = useState(null);
  const [contextLoading, setContextLoading] = useState(true);
  const [contextError, setContextError] = useState("");
  const [chatConversation, setChatConversation] = useState([
    ["bot", "Hello! Ask me a question about the knowledge available to your role."],
  ]);
  const [chatQuery, setChatQuery] = useState("");
  const [chatAsking, setChatAsking] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const loadUserContext = async () => {
      const resolvedUserId = Number(user_id) || Number(localStorage.getItem("userid"));
      if (!resolvedUserId) {
        if (!cancelled) {
          setContextError("Your user session is missing. Please sign in again.");
          setContextLoading(false);
        }
        return;
      }
      try {
        const result = await apiRequest("user-context", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ user_id: resolvedUserId }),
        });
        if (!cancelled) {
          setUserContext(result);
          setContextError("");
        }
      } catch (reqErr) {
        if (!cancelled) {
          setUserContext(null);
          setContextError(reqErr.message);
        }
      } finally {
        if (!cancelled) setContextLoading(false);
      }
    };
    loadUserContext();
    return () => {
      cancelled = true;
    };
  }, [user_id]);

  const selectedDocument = useMemo(
    () => documents.find((d) => d.document_id === selectedDocumentId),
    [documents, selectedDocumentId]
  );

  const classificationCounts = useMemo(
    () => selectedDocument?.classification_counts || {},
    [selectedDocument]
  );

  const readyDocuments = useMemo(
    () => documents.filter((d) => d.status === "ready"),
    [documents]
  );

  useEffect(() => {
    if (!userContext || userContext.is_admin || loadingDocuments) return;
    const selectedIsReady = readyDocuments.some((d) => d.document_id === selectedDocumentId);
    if (!selectedIsReady) {
      setSelectedDocumentId(readyDocuments[0]?.document_id || "");
    }
  }, [userContext, loadingDocuments, readyDocuments, selectedDocumentId]);

  const loadRoles = useCallback(async () => {
    try {
      const res = await apiRequest("roles");
      if (Array.isArray(res.roles) && res.roles.length > 0) setRoles(res.roles);
    } catch {
      // keep fallback DEMO_ROLES
    }
  }, []);

  const loadDocuments = useCallback(async (preferredDocumentId = "") => {
    setLoadingDocuments(true);
    try {
      const result = await apiRequest("documents");
      const nextDocuments = result.documents || [];
      setDocuments(nextDocuments);
      setSelectedDocumentId((current) => {
        const requested = preferredDocumentId || current;
        if (requested && nextDocuments.some((d) => d.document_id === requested)) {
          return requested;
        }
        return nextDocuments[0]?.document_id || "";
      });
      setError("");
    } catch (reqErr) {
      setError(reqErr.message);
    } finally {
      setLoadingDocuments(false);
    }
  }, []);

  const loadDocumentDetails = useCallback(async (documentId) => {
    if (!documentId) {
      setUnits([]);
      setReviewUnits([]);
      setNotification(null);
      return;
    }
    try {
      const token = localStorage.getItem("token");
 if (!token) throw new Error("Authentication required");

 const headers = { Authorization: `Bearer ${token}` };

 const [unitsResponse, reviewResponse] = await Promise.all([
  fetch(`/api/role-rag/admin-units?document_id=${encodeURIComponent(documentId)}`, { headers }),
  fetch(`/api/role-rag/admin-review?document_id=${encodeURIComponent(documentId)}`, { headers }),
 ]);

 const [unitsResult, reviewResult] = await Promise.all([
  readJson(unitsResponse),
  readJson(reviewResponse),
 ]);
      setUnits(unitsResult.units || []);
      setReviewUnits(reviewResult.units || []);
      setNotification(reviewResult.notification || unitsResult.notification || null);
      setError("");
    } catch (reqErr) {
      setError(reqErr.message);
    }
  }, []);

  useEffect(() => {
    if (!userContext) return undefined;
    loadDocuments();
    if (userContext.is_admin) loadRoles();
    return () => {
      if (pollTimerRef.current) clearTimeout(pollTimerRef.current);
    };
  }, [userContext, loadDocuments, loadRoles]);

  useEffect(() => {
    if (!userContext?.is_admin) return;
    loadDocumentDetails(selectedDocumentId);
    setAnswer(null);
  }, [userContext, selectedDocumentId, loadDocumentDetails]);

  const pollJob = useCallback(
    async (jobId, documentId) => {
      try {
        const nextJob = await apiRequest(`jobs/${jobId}`);
        setJob(nextJob);
        if (nextJob.status === "ready") {
          message.success("Role classification completed.");
          await loadDocuments(documentId);
          await loadDocumentDetails(documentId);
          return;
        }
        if (nextJob.status === "failed") {
          setError(nextJob.error || "Role classification failed.");
          message.error(nextJob.error || "Role classification failed.");
          return;
        }
        pollTimerRef.current = setTimeout(() => pollJob(jobId, documentId), 10000);
      } catch (reqErr) {
        setError(reqErr.message);
      }
    },
    [loadDocumentDetails, loadDocuments]
  );

  const startJob = async (documentId) => {
    const nextJob = await apiRequest("jobs", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ document_id: documentId }),
    });
    setJob(nextJob);
    message.info("Document classification started.");
    pollJob(nextJob.job_id, documentId);
  };

  const uploadDocument = async () => {
    if (!selectedFile) {
      message.warning("Choose a document first.");
      return;
    }
    setUploading(true);
    setError("");
    setAnswer(null);
    try {
      const formData = new FormData();
      formData.append("file", selectedFile);
      const uploadResult = await apiRequest("ingest", { method: "POST", body: formData });
      const documentId = uploadResult.document_id;
      if (!documentId) throw new Error("The upload response did not include a document ID.");
      await loadDocuments(documentId);
      setSelectedDocumentId(documentId);
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      await startJob(documentId);
    } catch (reqErr) {
      setError(reqErr.message);
      message.error(reqErr.message);
    } finally {
      setUploading(false);
    }
  };

  const processSelectedDocument = async () => {
    if (!selectedDocumentId) {
      message.warning("Select a document first.");
      return;
    }
    try {
      await startJob(selectedDocumentId);
    } catch (reqErr) {
      setError(reqErr.message);
      message.error(reqErr.message);
    }
  };

  const askQuestion = async () => {
    if (!selectedDocumentId) {
      message.warning("Select a processed document.");
      return;
    }
    if (!query.trim()) {
      message.warning("Enter a question.");
      return;
    }
    setAsking(true);
    setError("");
    setAnswer(null);
    try {
      const result = await apiRequest("query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          document_id: selectedDocumentId,
          role: selectedRole,
          query: query.trim(),
        }),
      });
      setAnswer(result);
    } catch (reqErr) {
      setError(reqErr.message);
      message.error(reqErr.message);
    } finally {
      setAsking(false);
    }
  };

  const changeUserDocument = (documentId) => {
    if (documentId === selectedDocumentId) return;
    setSelectedDocumentId(documentId);
    setChatQuery("");
    setChatConversation([["bot", "Hello! Ask me a question about the knowledge available to your role."]]);
  };

  const askUserQuestion = async () => {
    const cleanQuery = chatQuery.trim();
    if (!cleanQuery) return;
    if (!selectedDocumentId) {
      setChatConversation((prev) => [...prev, ["bot", "No ready Role-Aware knowledge source is available."]]);
      return;
    }
    const resolvedUserId = Number(userContext?.user_id) || Number(user_id) || Number(localStorage.getItem("userid"));
    if (!resolvedUserId) {
      setChatConversation((prev) => [...prev, ["bot", "Your user session is missing. Please sign in again."]]);
      return;
    }
    setChatConversation((prev) => [...prev, ["user", cleanQuery]]);
    setChatQuery("");
    setChatAsking(true);
    try {
      const result = await apiRequest("user-query", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ document_id: selectedDocumentId, user_id: resolvedUserId, query: cleanQuery }),
      });
      setChatConversation((prev) => [...prev, ["bot", result.answer || "No response was returned."]]);
    } catch (reqErr) {
      setChatConversation((prev) => [...prev, ["bot", reqErr.message || "Role-Aware chat request failed."]]);
    } finally {
      setChatAsking(false);
    }
  };

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [chatConversation, chatAsking]);

  useEffect(() => {
 if (!showReview) return;

 const timer = setTimeout(() => {
  reviewQueueRef.current?.scrollIntoView({
   behavior: "smooth",
   block: "start",
  });
 }, 150);

 return () => clearTimeout(timer);
}, [showReview]);

 const repairReviewUnits = async () => {
    if (!selectedDocumentId) return;
    setRepairing(true);
    setError("");
    try {
      const token = localStorage.getItem("token");
 if (!token) throw new Error("Authentication required");

 const response = await fetch("/api/role-rag/admin-repair", {
  method: "POST",
  headers: {
   "Content-Type": "application/json",
   Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({ document_id: selectedDocumentId }),
 });

 const result = await readJson(response);
      setNotification(result.notification || null);
      await loadDocuments(selectedDocumentId);
      await loadDocumentDetails(selectedDocumentId);
      message.success(`${result.repaired_count || 0} unit(s) repaired.`);
    } catch (reqErr) {
      setError(reqErr.message);
      message.error(reqErr.message);
    } finally {
      setRepairing(false);
    }
  };

  const tabs = getModelOptimizationTabs(hasPage);

  if (contextLoading) {
    return <LoadingSpinner tip="Loading Role-Aware access..." />;
  }

  if (contextError) {
    return (
      <div>
        <PageHeroBanner title="Model Optimization" backgroundImage="/modeloptimization.png" tabs={tabs} activeKey="role-aware-rag" />
        <Alert type="error" showIcon message="Role-Aware RAG access unavailable" description={contextError} />
      </div>
    );
  }

  if (userContext && !userContext.is_admin) {
    return (
      <div>
        <PageHeroBanner title="Model Optimization" backgroundImage="/modeloptimization.png" tabs={tabs} activeKey="role-aware-rag" />
        <Card
          style={{ maxWidth: 1050, margin: "0 auto" }}
          title={
            <div>
              <Title level={4} style={{ margin: 0 }}>Role-Aware Chat</Title>
              <Text type="secondary" style={{ fontSize: 13 }}>
                Chat using your {userContext.platform_role} access.
              </Text>
            </div>
          }
          extra={<Tag color="blue">Access: {userContext.platform_role}</Tag>}
        >
          <Space style={{ width: "100%", marginBottom: 12 }} wrap>
            <Text strong>Knowledge source</Text>
            <Select
              style={{ minWidth: 320 }}
              value={selectedDocumentId || undefined}
              placeholder="No ready knowledge source"
              disabled={chatAsking || readyDocuments.length === 0}
              onChange={changeUserDocument}
              options={readyDocuments.map((d) => ({ value: d.document_id, label: d.document_name }))}
            />
          </Space>

          <div className="kortex-chat-header-bar" style={{ borderRadius: 4, marginBottom: 12 }} />

          <div style={{ height: "42vh", minHeight: 280, overflowY: "auto", display: "flex", flexDirection: "column", gap: 12, padding: 8 }}>
            {chatConversation.map((item, idx) =>
              item[0] === "bot" ? (
                <BotReplyBubble key={idx} text={item[1]} animate={idx > 0} />
              ) : (
                <UserQueryBubble key={idx} text={item[1]} />
              )
            )}
            {chatAsking && (
              <Space>
                <Spin size="small" />
                <Text type="secondary">Generating response...</Text>
              </Space>
            )}
            <div ref={chatEndRef} />
          </div>

          <Space.Compact style={{ width: "100%", marginTop: 12 }}>
            <Input
              value={chatQuery}
              onChange={(e) => setChatQuery(e.target.value)}
              placeholder="Ask a question"
              disabled={chatAsking || readyDocuments.length === 0}
              onPressEnter={askUserQuestion}
            />
            <Button
              type="primary"
              loading={chatAsking}
              disabled={readyDocuments.length === 0 || !chatQuery.trim()}
              onClick={askUserQuestion}
            >
              Send
            </Button>
          </Space.Compact>
        </Card>
      </div>
    );
  }

  const denied = isDeniedAnswer(answer?.answer);
  const jobActive = job && ["queued", "processing"].includes(job.status);

  const manualRoleOptions = Array.from(
 new Set(
  [...roles, "general"]
   .map((role) => roleKey(role))
   .filter((role) => role && role !== "admin" && role !== "review_required")
 )
).map((value) => ({
 value,
 label: ROLE_LABELS[value] || value.replace(/_/g, " "),
}));

 const saveManualClassification = async (chunkId) => {
  const selectedRoles = manualRoles[chunkId] || [];

  if (!selectedDocumentId || !userContext?.is_admin) {
   message.error("Admin access required.");
   return;
  }

  if (!selectedRoles.length) {
   message.warning("Select at least one role.");
   return;
  }

  if (selectedRoles.includes("general") && selectedRoles.length > 1) {
   message.error("General cannot be combined with other roles.");
   return;
  }

  const token = localStorage.getItem("token");

  if (!token) {
   message.error("Please sign in again.");
   return;
  }

  setSavingChunkId(chunkId);
  setError("");

  try {
   const response = await fetch("/api/role-rag/manual-label", {
    method: "POST",
    headers: {
     "Content-Type": "application/json",
     Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
     document_id: selectedDocumentId,
     chunk_id: chunkId,
     roles: selectedRoles,
    }),
   });

   await readJson(response);

   await loadDocuments(selectedDocumentId);
   await loadDocumentDetails(selectedDocumentId);

   setManualRoles((prev) => {
    const next = { ...prev };
    delete next[chunkId];
    return next;
   });

   message.success("Classification saved successfully.");
  } catch (reqErr) {
   setError(reqErr.message);
   message.error(reqErr.message);
  } finally {
   setSavingChunkId(null);
  }
 };

 const reviewColumns = [
  {
   title: "Assign roles",
   key: "manual_roles",
   width: 280,
   render: (_, record) => (
    <Select
     mode="multiple"
     style={{ width: "100%" }}
     placeholder="Select roles"
     value={manualRoles[record.chunk_id] || []}
     disabled={savingChunkId !== null}
     options={manualRoleOptions}
     onChange={(values) => {
      const nextRoles = values.includes("general")
       ? values[values.length - 1] === "general"
        ? ["general"]
        : values.filter((role) => role !== "general")
       : values;

      setManualRoles((prev) => ({
       ...prev,
       [record.chunk_id]: nextRoles,
      }));
     }}
    />
   ),
  },
  {
   title: "Action",
   key: "manual_action",
   render: (_, record) => (
    <Button
     type="primary"
     size="small"
     loading={savingChunkId === record.chunk_id}
     disabled={
      savingChunkId !== null ||
      !(manualRoles[record.chunk_id] || []).length
     }
     onClick={() => saveManualClassification(record.chunk_id)}
    >
     Save
    </Button>
   ),
  },
    { title: "Chunk", dataIndex: "chunk_index", key: "chunk_index" },
    { title: "Section", dataIndex: "section_title", key: "section_title" },
    { title: "Type", dataIndex: "unit_type", key: "unit_type" },
    
    { title: "Reason", dataIndex: "reason", key: "reason" },
    { title: "Preview", dataIndex: "preview", key: "preview", width: 380 },
  ];

  return (
    <div>
      <PageHeroBanner title="Model Optimization" backgroundImage="/modeloptimization.png" tabs={tabs} activeKey="role-aware-rag" />

      <Space direction="vertical" style={{ width: "100%" }} size={16}>
        <Card
          style={{
            background: "linear-gradient(125deg, #0A1D37 0%, #0F4C75 65%, #0D9488 100%)",
            border: "none",
            borderBottom: "3px solid #14B8A6",
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", flexWrap: "wrap", gap: 16 }}>
            <div>
              <Space align="center">
                <SafetyCertificateOutlined style={{ color: "#FFFFFF", fontSize: 26 }} />
                <Title level={3} style={{ color: "#FFFFFF", margin: 0 }}>Role-Aware RAG</Title>
              </Space>
              <Text style={{ color: "rgba(255,255,255,0.85)", display: "block", marginTop: 8, maxWidth: 680 }}>
                Classify document units by specialist role, retrieve only authorized evidence, and escalate uncertain content for Admin review.
              </Text>
            </div>
            
          </div>
        </Card>

        {error && <Alert type="error" showIcon message="Request failed" description={error} />}

        {notification?.requires_review && (
          <Alert
            type="warning"
            showIcon
            icon={<WarningOutlined style={{ fontSize: 20 }} />}
            message="Admin review required"
            description={notification.message}
            action={
              <Button type="primary" onClick={() => setShowReview((c) => !c)}>
                {showReview ? "Hide queue" : "Open review queue"}
              </Button>
            }
          />
        )}

        <Row gutter={[16, 16]}>
          <Col xs={24} xl={10}>
            <Card title={<Space><CloudUploadOutlined style={{ fontSize: 18 }} />Document setup</Space>}>
              <Space direction="vertical" style={{ width: "100%" }} size={14}>
                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Upload a document</Text>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,.docx,.txt,.csv"
                    onChange={(e) => setSelectedFile(e.target.files?.[0] || null)}
                  />
                  <Text type="secondary" style={{ display: "block", fontSize: 12, marginTop: 4 }}>
                    Supported formats: PDF, DOCX, TXT and CSV.
                  </Text>
                  <Button
                    type="primary"
                    block
                    style={{ marginTop: 10 }}
                    loading={uploading}
                    disabled={!selectedFile}
                    onClick={uploadDocument}
                  >
                    Upload and classify
                  </Button>
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Existing document</Text>
                  <Select
                    style={{ width: "100%" }}
                    loading={loadingDocuments}
                    value={selectedDocumentId || undefined}
                    placeholder="No documents found"
                    onChange={setSelectedDocumentId}
                    options={documents.map((doc) => ({
                      value: doc.document_id,
                      label: `${doc.document_name} | ${doc.status}`,
                    }))}
                  />
                </div>

                <Row gutter={12}>
                  <Col span={12}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>Status</Text>
                      <div style={{ fontWeight: 600, textTransform: "capitalize" }}>
                        {selectedDocument?.status || "Not selected"}
                      </div>
                    </Card>
                  </Col>
                  <Col span={12}>
                    <Card size="small">
                      <Text type="secondary" style={{ fontSize: 12 }}>Units</Text>
                      <div style={{ fontWeight: 600 }}>{selectedDocument?.chunk_count || 0}</div>
                    </Card>
                  </Col>
                </Row>

                <Space>
                  <Button
                    icon={<SyncOutlined />}
                    disabled={!selectedDocumentId || jobActive}
                    onClick={processSelectedDocument}
                  >
                    Reclassify
                  </Button>
                  <Button onClick={() => loadDocuments(selectedDocumentId)}>Refresh</Button>
                </Space>
              </Space>
            </Card>
          </Col>

          <Col xs={24} xl={14}>
            <Card
              title={<Space><DatabaseOutlined style={{ fontSize: 18 }} />Classification summary</Space>}
              extra={selectedDocument && <Text type="secondary">{selectedDocument.document_name}</Text>}
            >
              {jobActive && (
                <Alert
                  type="info"
                  showIcon
                  style={{ marginBottom: 16 }}
                  message="Classifying document units"
                  description={
                    <div>
                      <div>
                        {job.total_units > 0 ? `${job.total_units} units discovered.` : "Extracting structural units."} Processing may take several minutes.
                      </div>
                      <Progress percent={35} status="active" showInfo={false} style={{ marginTop: 8 }} />
                    </div>
                  }
                />
              )}

              <Row gutter={[12, 12]}>
                {Object.entries(classificationCounts).map(([role, count]) => (
 <Col xs={12} md={8} key={role}>
  <MetricStatCard
   label={ROLE_LABELS[roleKey(role)] || role.replace(/_/g, " ")}
   value={count ?? 0}
  />
 </Col>
))}
              </Row>

              <Alert
                style={{ marginTop: 16 }}
                type="info"
                showIcon
                icon={<SafetyCertificateOutlined style={{ fontSize: 18 }} />}
                message="Retrieval rule"
                description="Only chunks assigned to the selected role, plus safe General chunks, are supplied to the answer model. Review-required chunks remain excluded for every non-Admin role."
              />
            </Card>
          </Col>
        </Row>

        <Card title={<Space><SearchOutlined style={{ fontSize: 18 }} />Role-based retrieval test</Space>}>
          <Row gutter={[16, 16]} align="top">
            <Col xs={24} md={6}>
              <Text strong style={{ display: "block", marginBottom: 6 }}>Test as role</Text>
              <Select
                style={{ width: "100%" }}
                value={selectedRole}
                onChange={(val) => {
                  setSelectedRole(val);
                  setAnswer(null);
                }}
                options={roles.map((r) => ({
  value: r,
  label: ROLE_LABELS[roleKey(r)] || r,
}))}
              />
            </Col>
            <Col xs={24} md={14}>
              <Text strong style={{ display: "block", marginBottom: 6 }}>Question</Text>
              <TextArea
                rows={3}
                value={query}
                placeholder="Ask a question about the selected document..."
                onChange={(e) => setQuery(e.target.value)}
              />
            </Col>
            <Col xs={24} md={4}>
              <Button
                type="primary"
                block
                size="large"
                style={{ marginTop: 28 }}
                loading={asking}
                disabled={!selectedDocumentId || !query.trim()}
                onClick={askQuestion}
              >
                Ask
              </Button>
            </Col>
          </Row>

          {answer && (
            <Row gutter={[16, 16]} style={{ marginTop: 20 }}>
              <Col xs={24} lg={14}>
                <Alert
                  type={denied ? "warning" : "success"}
                  showIcon
                  icon={denied ? <WarningOutlined style={{ fontSize: 18 }} /> : <CheckCircleOutlined style={{ fontSize: 18 }} />}
                  message={denied ? "Access-constrained response" : "Authorized answer"}
                  description={
                    <div>
                      <div style={{ whiteSpace: "pre-wrap", marginBottom: 12 }}>{answer.answer}</div>
                      <Space wrap>
                        <Tag>Selected role: {answer.selected_role}</Tag>
                        <Tag>Sources: {(answer.sources || []).length}</Tag>
                      </Space>
                    </div>
                  }
                />
              </Col>
              <Col xs={24} lg={10}>
                <Text strong style={{ display: "block", marginBottom: 8 }}>Retrieved evidence</Text>
                <div style={{ maxHeight: 340, overflowY: "auto", display: "flex", flexDirection: "column", gap: 8 }}>
                  {(answer.sources || []).length === 0 ? (
                    <Text type="secondary">No authorized sources were returned.</Text>
                  ) : (
                    (answer.sources || []).map((source, idx) => (
                      <Card size="small" key={source.chunk_id || idx}>
                        <div style={{ display: "flex", justifyContent: "space-between" }}>
                          <Text strong>
                            Chunk {source.chunk_id ? source.chunk_id.split(":").pop() : "Unknown"}
                          </Text>
                          <Text type="secondary" style={{ fontSize: 12 }}>
                            Distance: {Number(source.similarity_score).toFixed(3)}
                          </Text>
                        </div>
                        <Space wrap style={{ marginTop: 8 }}>
                          {(source.roles || []).map((r) => <RoleBadge key={r} role={r} />)}
                          {source.is_general && <RoleBadge role="general" />}
                        </Space>
                      </Card>
                    ))
                  )}
                </div>
              </Col>
            </Row>
          )}
        </Card>

        {showReview && (
          <Card
            ref={reviewQueueRef}
 style={{ scrollMarginTop: 90 }}
 title="Admin review queue"
            extra={
              <Button type="primary" loading={repairing} disabled={!selectedDocumentId} onClick={repairReviewUnits}>
                Auto-repair safe units
              </Button>
            }
          >
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Ambiguous, mixed, failed, or suspicious units are withheld until reviewed.
            </Text>
            <Table
              rowKey="chunk_id"
              columns={reviewColumns}
              dataSource={reviewUnits}
              pagination={false}
              scroll={{ x: true }}
              locale={{ emptyText: "No units currently require review." }}
            />
          </Card>
        )}

        <Card title={<Space><FileTextOutlined style={{ fontSize: 18 }} />Indexed units</Space>} extra={<Text type="secondary">{units.length} total</Text>}>
          <div style={{ maxHeight: 420, overflowY: "auto" }}>
            <Row gutter={[12, 12]}>
              {units.map((unit) => (
                <Col xs={24} md={12} key={unit.chunk_id}>
                  <Card size="small">
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <Text strong>Chunk {unit.chunk_index}</Text>
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        {Number(unit.confidence || 0).toFixed(2)}
                      </Text>
                    </div>
                    <Space wrap style={{ marginTop: 8 }}>
                      {(unit.roles || []).map((r) => <RoleBadge key={r} role={r} />)}
                    </Space>
                    <Text type="secondary" style={{ display: "block", fontSize: 12, marginTop: 8 }}>
                      {unit.section_title}
                    </Text>
                    <div style={{ marginTop: 6, fontSize: 13 }}>{unit.preview}</div>
                  </Card>
                </Col>
              ))}
            </Row>
          </div>
        </Card>
      </Space>
    </div>
  );
}
