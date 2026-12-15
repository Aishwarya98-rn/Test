import React, { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Col, Input, Row, Select, Space, Tag, Typography, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import axios from "axios";
import { API_ENDPOINTS } from "@/api/endpoints";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { SearchInsightsSessionsPanel } from "@/components/organisms/SearchInsightsSessionsPanel";
import { SearchInsightsResultsPanel } from "@/components/organisms/SearchInsightsResultsPanel";

const { TextArea } = Input;
const { Text } = Typography;

export function SearchInsightsPage({ user_id }) {
  const { hasPage } = useTabPermission(2, user_id);
  const [tab, setTab] = useState(0);
  const [loading1, setLoading1] = useState(false);
  const [ragfileList, setRagfileList] = useState([]);
  const [fileId, setFileId] = useState("");
  const [loading, setLoading] = useState(false);
  const [prompt, setPrompt] = useState("");
  const [noResultFound, setNoResultFound] = useState("");
  const [searchMode, setSearchMode] = useState("relevant");
  const [insightsResult, setInsightsResult] = useState(null);
  const [filtersJson, setFiltersJson] = useState("{}");
  const [searchSessions, setSearchSessions] = useState([]);
  const [selectedSessionId, setSelectedSessionId] = useState("");
  const [selectedSession, setSelectedSession] = useState(null);
  const [sessionHistory, setSessionHistory] = useState([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const fileInputRef = useRef(null);

  const currentUserId = () => {
    const stored = localStorage.getItem("userid");
    return stored ? parseInt(stored, 10) : null;
  };

  const loadSearchSessions = async () => {
    const userId = currentUserId();
    if (!userId) return;
    setSessionsLoading(true);
    try {
      const response = await axios.post(API_ENDPOINTS.SEARCH_INSIGHTS_SESSIONS, {
        user_id: userId,
        action: "list",
      });
      setSearchSessions(response.data?.sessions || []);
    } catch {
      // ignore
    } finally {
      setSessionsLoading(false);
    }
  };

  useEffect(() => {
    loadSearchSessions();
  }, []);

  const openSearchSession = async (sessionId) => {
    const userId = currentUserId();
    if (!userId || !sessionId) return;
    setSessionsLoading(true);
    try {
      const response = await axios.post(API_ENDPOINTS.SEARCH_INSIGHTS_SESSIONS, {
        user_id: userId,
        action: "open",
        session_id: sessionId,
      });
      const session = response.data?.session || null;
      const history = response.data?.history || [];
      setSelectedSessionId(sessionId);
      setSelectedSession(session);
      setSessionHistory(history);
      setFileId(sessionId);
      if (history.length > 0) {
        setInsightsResult(history[0].result || null);
        setPrompt(history[0].query || "");
      } else {
        setInsightsResult(null);
        setPrompt("");
      }
      setNoResultFound("");
      setTab(1);
    } catch (error) {
      message.error(error?.response?.data?.error || "Unable to open Search Insights session.");
    } finally {
      setSessionsLoading(false);
    }
  };

  const startNewSearchSession = () => {
    setSelectedSessionId("");
    setSelectedSession(null);
    setSessionHistory([]);
    setFileId("");
    setInsightsResult(null);
    setPrompt("");
    setFiltersJson("{}");
    setRagfileList([]);
    setNoResultFound("");
    setTab(0);
  };

  const openHistoricalResult = (run) => {
    setPrompt(run?.query || "");
    setInsightsResult(run?.result || null);
    setNoResultFound("");
    setTab(1);
  };

  const uploadFile = () => {
    if (ragfileList.length === 0) {
      message.warning("Input Valid File");
      return;
    }
    const newData = new FormData();
    ragfileList.forEach((f) => newData.append("file", f));
    newData.append("user_id", parseInt(localStorage.getItem("userid"), 10));
    setLoading1(true);

    axios
      .post(API_ENDPOINTS.SEARCH_INSIGHTS_UPLOAD, newData)
      .then((res) => {
        const session = res.data?.search_insights_session;
        setFileId(res.data.file_id);
        if (session?.session_id) {
          setSelectedSessionId(session.session_id);
          setSelectedSession(session);
          setSessionHistory([]);
          loadSearchSessions();
        }
        message.success(res.data.message);
      })
      .catch(() => message.error("Error in uploading file"))
      .finally(() => setLoading1(false));
  };

  const executeAnalysis = () => {
    if (!selectedSessionId || !fileId) {
      message.warning("Please select or upload a session first.");
      return;
    }
    if (searchMode !== "all" && (!prompt || !prompt.trim())) {
      message.warning("Search query is required.");
      return;
    }

    let parsedFilters = {};
    try {
      parsedFilters = filtersJson.trim() ? JSON.parse(filtersJson) : {};
    } catch {
      message.warning("Filters must be a valid JSON object.");
      return;
    }
    if (parsedFilters === null || Array.isArray(parsedFilters) || typeof parsedFilters !== "object") {
      message.warning("Filters must be a JSON object.");
      return;
    }

    const requestData = {
      user_id: currentUserId(),
      session_id: selectedSessionId,
      query: searchMode === "all" ? "" : prompt.trim(),
      filters: parsedFilters,
      preview_limit: 50,
    };

    setLoading(true);
    setInsightsResult(null);
    setNoResultFound("");
    localStorage.removeItem("answers");
    localStorage.removeItem("searchInsightsResult");

    axios
      .post(API_ENDPOINTS.SEARCH_INSIGHTS_ANALYZE, requestData, {
        headers: { "Content-Type": "application/json" },
      })
      .then((res) => {
        if (res.data?.status === "success") {
          setInsightsResult(res.data);
          setSessionHistory((prev) => [
            {
              run_id: res.data.run_id || `${Date.now()}`,
              query: searchMode === "all" ? "" : prompt.trim(),
              created_on: new Date().toISOString(),
              result: res.data,
            },
            ...prev,
          ]);
          loadSearchSessions();
          localStorage.setItem("searchInsightsResult", JSON.stringify(res.data));

          const structuredMatched = res.data.result_summary?.structured_records_matched ?? 0;
          const documentRanked = res.data.result_summary?.document_records_ranked ?? 0;
          const evidenceReturned = res.data.evidence?.length ?? 0;
          if (structuredMatched === 0 && documentRanked === 0 && evidenceReturned === 0) {
            setNoResultFound(
              "No matching evidence was found. Try another investigation query or use Analyze all content."
            );
          }
          message.success("Search Insights analysis completed.");
        } else {
          setNoResultFound(res.data?.error || "The analysis completed without a usable result.");
        }
      })
      .catch((error) => {
        const msg =
          error?.response?.data?.error ||
          error?.response?.data?.message ||
          error?.message ||
          "Search Insights request failed.";
        setNoResultFound(String(msg));
        message.error(String(msg));
      })
      .finally(() => setLoading(false));
  };

  return (
    <div>
      <PageHeroBanner
        title="Model Optimization"
        backgroundImage="/modeloptimization.png"
        tabs={getModelOptimizationTabs(hasPage)}
        activeKey="search-insights"
      />

      <Row gutter={[16, 16]}>
        <Col xs={24} lg={9}>
          <Space direction="vertical" style={{ width: "100%" }} size={14}>
            <Space direction="vertical" style={{ width: "100%" }} size={8}>
              <Button
                block
                size="large"
                type={tab === 0 ? "primary" : "default"}
                onClick={() => setTab(0)}
                style={{ height: 54, justifyContent: "flex-start", gap: 12 }}
              >
                <img src="/document-icon.svg" alt="" width={24} height={24} style={{ filter: tab === 0 ? "brightness(0) invert(1)" : undefined }} />
                Document Loader
              </Button>
              <Button
                block
                size="large"
                type={tab === 1 ? "primary" : "default"}
                onClick={() => setTab(1)}
                style={{ height: 54, justifyContent: "flex-start", gap: 12 }}
              >
                <img src="/output-icon.svg" alt="" width={22} height={22} style={{ filter: tab === 1 ? "brightness(0) invert(1)" : undefined }} />
                Output
              </Button>
            </Space>

            <SearchInsightsSessionsPanel
              sessions={searchSessions}
              selectedSessionId={selectedSessionId}
              selectedSession={selectedSession}
              history={sessionHistory}
              loading={sessionsLoading}
              onRefresh={loadSearchSessions}
              onSelect={openSearchSession}
              onNew={startNewSearchSession}
              onOpenResult={openHistoricalResult}
            />

            {tab === 1 && (
              <Card size="small" title="Investigation">
                <Space direction="vertical" style={{ width: "100%" }} size={12}>
                  <div>
                    <Text strong style={{ display: "block", marginBottom: 4 }}>Search scope</Text>
                    <Select
                      style={{ width: "100%" }}
                      value={searchMode}
                      onChange={setSearchMode}
                      options={[
                        { value: "relevant", label: "Relevant evidence" },
                        { value: "all", label: "Analyze all content" },
                      ]}
                    />
                  </div>
                  <div>
                    <Text strong style={{ display: "block", marginBottom: 4 }}>Optional filters</Text>
                    <TextArea
                      rows={3}
                      value={filtersJson}
                      onChange={(e) => setFiltersJson(e.target.value)}
                      placeholder='{"region":"West"}'
                    />
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      JSON object using source field names.
                    </Text>
                  </div>
                  <Card size="small" title="Adaptive analysis" styles={{ body: { fontSize: 12 } }}>
                    <div>✓ Structured analysis when supported</div>
                    <div>✓ Local MiniLM semantic evidence</div>
                    <div>✓ Themes when evidence supports clustering</div>
                    <div>✓ Timeline when dates are present</div>
                    <div>✓ Change and potential-conflict candidates</div>
                  </Card>
                </Space>
              </Card>
            )}
          </Space>
        </Col>

        <Col xs={24} lg={15}>
          {tab === 0 ? (
            <Card title="Document Loader">
              <Space direction="vertical" style={{ width: "100%" }} size={16}>
                <div>
                  <Text strong style={{ display: "block" }}>File Upload</Text>
                  <Text type="secondary" style={{ fontSize: 12, display: "block", marginBottom: 8 }}>
                    Max Size: 10MB • File Types: .pdf / .txt / .docx / .csv / .xlsx
                  </Text>
                  <Space wrap>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".pdf,.txt,.docx,.csv,.xlsx"
                      multiple
                      onChange={(e) => {
                        const selectedFiles = Array.from(e.target.files || []);
                        const allowedExtensions = [".pdf", ".txt", ".docx", ".csv", ".xlsx"];
                        const oversized = selectedFiles.find((f) => f.size > 10 * 1024 * 1024);
                        if (oversized) {
                          message.warning(`${oversized.name} exceeds the 10 MB limit.`);
                          e.target.value = "";
                          return;
                        }
                        const invalid = selectedFiles.find((f) => {
                          const dot = f.name.lastIndexOf(".");
                          const ext = dot >= 0 ? f.name.slice(dot).toLowerCase() : "";
                          return !allowedExtensions.includes(ext);
                        });
                        if (invalid) {
                          message.warning(`Unsupported file type: ${invalid.name}`);
                          e.target.value = "";
                          return;
                        }
                        setRagfileList((prev) => [...prev, ...selectedFiles]);
                        e.target.value = "";
                      }}
                    />
                    <Button type="primary" icon={<UploadOutlined />} loading={loading1} onClick={uploadFile}>
                      Upload
                    </Button>
                  </Space>
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Data Encryption standard</Text>
                  <Select
                    style={{ width: 240 }}
                    defaultValue="AES"
                    options={[
                      { value: "Select", label: "Select" },
                      { value: "AES", label: "AES" },
                      { value: "RSA", label: "RSA" },
                      { value: "Triple DES", label: "Triple DES" },
                    ]}
                  />
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Content Added</Text>
                  <Space wrap>
                    {ragfileList.map((file, idx) => (
                      <Tag
                        key={`${file.name}-${idx}`}
                        closable
                        color="blue"
                        onClose={() => setRagfileList((prev) => prev.filter((_, i) => i !== idx))}
                      >
                        {file.name}
                      </Tag>
                    ))}
                  </Space>
                </div>

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    type="primary"
                    onClick={() => {
                      if (!fileId) {
                        message.warning("Please upload file firtst");
                        return;
                      }
                      setTab(1);
                    }}
                  >
                    Next
                  </Button>
                </div>
              </Space>
            </Card>
          ) : (
            <Card title="Search Insights Output">
              <Space direction="vertical" style={{ width: "100%" }} size={14}>
                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Query</Text>
                  <TextArea
                    rows={3}
                    disabled={searchMode === "all"}
                    placeholder={searchMode === "all" ? "Analyze all uploaded content" : "Enter search query"}
                    value={prompt}
                    onChange={(e) => setPrompt(e.target.value)}
                  />
                </div>
                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Filters</Text>
                  <TextArea
                    rows={2}
                    placeholder='{"Priority":["High","Critical"]}'
                    value={filtersJson}
                    onChange={(e) => setFiltersJson(e.target.value)}
                  />
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    Optional JSON filters. Column names are case-sensitive.
                  </Text>
                </div>
                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button type="primary" loading={loading} onClick={executeAnalysis}>
                    Execute
                  </Button>
                </div>

                {noResultFound && <Alert type="info" message={noResultFound} showIcon />}
                {insightsResult && <SearchInsightsResultsPanel result={insightsResult} />}
              </Space>
            </Card>
          )}
        </Col>
      </Row>
    </div>
  );
}
