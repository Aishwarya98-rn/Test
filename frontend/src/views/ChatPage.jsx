import React, { useEffect, useRef, useState } from "react";
import { Avatar, Button, Card, Col, Dropdown, Input, InputNumber, Modal, Popover, Row, Space, Spin, Tag, Typography, message, theme } from "antd";
import { CloseOutlined, DeleteOutlined, DownOutlined, InfoCircleOutlined, FullscreenOutlined, FullscreenExitOutlined, SendOutlined, SettingOutlined, StopOutlined } from "@ant-design/icons";
import { deleteRagPipeline, getRagPipelineDetails, getRagPipelineFileSummary, ragChat, ragChatClassifyIntent, ragChatCancel, ragChatExportPdf, ragFollowups, ragStore } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { BotReplyBubble, UserQueryBubble } from "@/components/molecules/ChatBubble";

const { Text, Title } = Typography;

export function ChatPage({ user_id }) {
 const { token: designToken } = theme.useToken();
  const { hasPage, isLoading: permLoading } = useTabPermission(2, user_id);
  const [conversation, setConversation] = useState([]);
 const [pdfDownloadingId, setPdfDownloadingId] = useState(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
 const activeRequestRef = useRef(null);
  const messagesEndRef = useRef(null);
  const [document, setDocument] = useState("");
 // KORTEX_CHAT_EXPAND_V1
 const [isChatExpanded, setIsChatExpanded] = useState(false);
 const [ragdropdown, setRagdropdown] = useState([]);
 const [selectedPipelineOwnerId, setSelectedPipelineOwnerId] = useState(null);
 const [pipelineInfoOpen, setPipelineInfoOpen] = useState(null);
 const [pipelineDropdownOpen, setPipelineDropdownOpen] = useState(false);
 const [pipelineInfo, setPipelineInfo] = useState({});
 const [pipelineInfoLoading, setPipelineInfoLoading] = useState(null);
 const [expandedSummaries, setExpandedSummaries] = useState({});

 useEffect(() => {
 if (!pipelineInfoOpen) return;

 const handleOutsideClick = (event) => {
 const target = event.target;

 if (!(target instanceof Element)) return;

 const insidePopover = target.closest(
 ".kortex-pipeline-info-popover"
 );

 const infoButton = target.closest(
 '[aria-label^="Information about"]'
 );

 if (insidePopover || infoButton) return;

 setPipelineInfoOpen(null);
 };

 const handleEscape = (event) => {
 if (event.key === "Escape") {
 setPipelineInfoOpen(null);
 }
 };

 window.document.addEventListener(
 "pointerdown",
 handleOutsideClick,
 true
 );

 window.document.addEventListener(
 "keydown",
 handleEscape
 );

 return () => {
 window.document.removeEventListener(
 "pointerdown",
 handleOutsideClick,
 true
 );

 window.document.removeEventListener(
 "keydown",
 handleEscape
 );
 };
 }, [pipelineInfoOpen]);

 const [fileSummaries, setFileSummaries] = useState({});
 const [fileSummaryLoading, setFileSummaryLoading] = useState({});
  const [token, setToken] = useState(256);
  const [temperature, setTemperature] = useState(0.5);
  const [topk, setTopk] = useState(3);
 useEffect(() => {
 const uid = Number(localStorage.getItem("userid"));

 ragStore({
 userid: uid,
 user_id: uid,
 format: "detailed"
 })
 .then((res) => {
 const pipelines = Array.isArray(res.data)
 ? res.data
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
 }))
 : [];

 const currentUserId = Number(localStorage.getItem("userid"));

 const sortedPipelines = [...pipelines].sort((a, b) => {
 const aOwn = a.owner_user_id === currentUserId;
 const bOwn = b.owner_user_id === currentUserId;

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

 setRagdropdown(sortedPipelines);
 setDocument("");
 setSelectedPipelineOwnerId(null);
 })
 .catch((error) => {
 setRagdropdown([]);
 setDocument("");
 setSelectedPipelineOwnerId(null);
 message.error(
 error?.response?.data?.error ||
 "Unable to load RAG pipelines."
 );
 });
 }, []);

  if (permLoading) return <LoadingSpinner />;

  const scrollToBottom = () => {
    setTimeout(() => {
      messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  };
 const handleDeletePipeline = (pipeline) => {
 const name = pipeline.pipeline_name;
 const ownerId = pipeline.owner_user_id;
 const currentUserId = Number(localStorage.getItem("userid"));

 const label = ownerId === currentUserId
 ? name
 : `${name} (User ${ownerId})`;

 Modal.confirm({
 title: `Delete "${label}"?`,
 content: `Are you sure you want to delete "${label}"?`,
 okText: "Delete",
 okButtonProps: { danger: true },
 onOk: async () => {
 try {
 await deleteRagPipeline({
 user_id: currentUserId,
 pipelinename: name,
 pipeline_owner_id: ownerId
 });

 setRagdropdown((current) =>
 current.filter((item) =>
 !(item.pipeline_name === name &&
 item.owner_user_id === ownerId)
 )
 );

 if (
 document === name &&
 selectedPipelineOwnerId === ownerId
 ) {
 setDocument("");
 setSelectedPipelineOwnerId(null);
 setIsChatExpanded(false);
 }

 message.success("RAG pipeline deleted successfully.");
 } catch (error) {
 message.error(
 error?.response?.data?.error ||
 "Failed to delete RAG pipeline."
 );
 }
 }
 });
 };


  
 const handleDownloadPdf = async (item, index) => {
  if (item?.[8] !== true) {
 message.warning("This response is not eligible for PDF export.");
 return false;
}
if (pdfDownloadingId !== null) return false;

  const content = String(item?.[1] || "").trim();

  if (!content) return false;

  const userId = Number(localStorage.getItem("userid"));

  if (!Number.isSafeInteger(userId) || userId <= 0) {
   message.error("Please sign in again.");
   return;
  }

  const originalQuery = String(item?.[6] || "");

  const title = originalQuery
   .replace(/\b(and|then)\s+(generate|create|make|download|export|save|convert)\b[\s\S]*?\bpdf\b/gi, "")
   .replace(/\bpdf\b/gi, "")
   .trim()
   .slice(0, 150) || "KORTEX Chat Response";

  setPdfDownloadingId(index);

  try {
   const response = await ragChatExportPdf({
    user_id: userId,
    title,
    content,
   });

   const blob = new Blob(
    [response.data],
    { type: "application/pdf" }
   );

   if (!blob.size) {
    throw new Error("Empty PDF response");
   }

   const signature = await blob.slice(0, 5).text();

   if (signature !== "%PDF-") {
    throw new Error("Invalid PDF response");
   }

   const url = URL.createObjectURL(blob);

   const link = window.document.createElement("a");

   const now = new Date();
 const timestamp =
  `${now.getFullYear()}` +
  `${String(now.getMonth() + 1).padStart(2, "0")}` +
  `${String(now.getDate()).padStart(2, "0")}_` +
  `${String(now.getHours()).padStart(2, "0")}` +
  `${String(now.getMinutes()).padStart(2, "0")}` +
  `${String(now.getSeconds()).padStart(2, "0")}`;

 const filename = `KORTEX_RAG_Answer_${timestamp}`;

   link.href = url;
   link.download = `${filename}.pdf`;

   window.document.body.appendChild(link);
   link.click();
   link.remove();

   setTimeout(() => URL.revokeObjectURL(url), 10000);

   message.success("PDF download started successfully.");
 return true;

  } catch (error) {
   console.error("PDF download failed:", error);
   message.error("Unable to generate PDF. Please try again.");
 return false;
  } finally {
   setPdfDownloadingId(null);
  }
 };


 const handleStopGenerating = () => {
  const controller = activeRequestRef.current;
  if (!controller) return;

 const requestId = controller.kortexRequestId;
 const userId = Number(localStorage.getItem("userid"));

 if (
  requestId &&
  Number.isSafeInteger(userId) &&
  userId > 0
 ) {
  ragChatCancel({
   request_id: requestId,
   user_id: userId,
  }).catch((error) => {
   console.warn(
    "Backend cancellation request failed:",
    error?.response?.status || error?.message
   );
  });
 }


  activeRequestRef.current = null;
  controller.abort();
 setLoading(false);
 setConversation((prev) => [
  ...prev,
  ["bot", "Response generation stopped by user."]
 ]);
 scrollToBottom();
 };

 const handleQuery = async () => {
  if (activeRequestRef.current) return;
    const cleanQuery = query.trim();

 let pdfRequested = false;
 let effectiveQuery = cleanQuery;
 const selectedPipeline = document.trim();
    const userId = localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null;

    if (!cleanQuery) {
      setConversation((prev) => [...prev, ["bot", "Please enter a query."]]);
      return;
    }
    if (!selectedPipeline) {
      setConversation((prev) => [...prev, ["bot", "Please select a RAG pipeline."]]);
      return;
    }

    const parsedTopK = Number(topk);
    const parsedToken = Number(token);
    const parsedTemperature = Number(temperature);

    if (!Number.isInteger(parsedTopK) || parsedTopK < 1 || parsedTopK > 20) {
      setConversation((prev) => [...prev, ["bot", "Top K must be an integer between 1 and 20."]]);
      return;
    }
    if (!Number.isInteger(parsedToken) || parsedToken < 1 || parsedToken > 2048) {
      setConversation((prev) => [...prev, ["bot", "Max tokens must be an integer between 1 and 2048."]]);
      return;
    }
    if (Number.isNaN(parsedTemperature) || parsedTemperature < 0 || parsedTemperature > 2) {
      setConversation((prev) => [...prev, ["bot", "Temperature must be between 0 and 2."]]);
      return;
    }
    if (!userId) {
      setConversation((prev) => [...prev, ["bot", "Your user session is missing. Please sign in again."]]);
      return;
    }

    const requestId = crypto.randomUUID();
 const controller = new AbortController();
 controller.kortexRequestId = requestId;
 activeRequestRef.current = controller;

 setLoading(true);
 setConversation((prev) => [...prev, ["user", cleanQuery]]);
    setQuery("");
    scrollToBottom();

    try {
      const intentResponse = await ragChatClassifyIntent(
 {
  user_id: userId,
  query: cleanQuery,
 request_id: requestId,
 },
 controller.signal
);

if (
 controller.signal.aborted ||
 activeRequestRef.current !== controller
) return;

const intent = intentResponse.data;

const allowedIntents = [
 "chat",
 "generate_pdf",
 "unsupported_export",
 "export_previous_pdf"
];

if (
 !intent ||
 !allowedIntents.includes(intent.intent)
) {
 throw new Error("Invalid intent classification.");
}

// Enforce supported export behavior.
if (intent.intent === "unsupported_export") {
 setConversation((prev) => [
  ...prev,
  [
   "bot",
   "KORTEX currently supports PDF generation only. " +
   "Word, Excel, PowerPoint, and other downloadable " +
   "document formats are not supported. " +
   "You can request a PDF instead."
  ]
 ]);
 scrollToBottom();
 return;
}

// Export the previous completed answer.
if (intent.intent === "export_previous_pdf") {
 const previous = conversation
 .map((item, index) => ({ item, index }))
 .filter(({ item }) =>
  item[0] === "bot" &&
  typeof item[1] === "string" &&
  item[1].trim() &&
  item[4]
 )
 .pop();

 if (!previous) {
  setConversation((prev) => [
   ...prev,
   ["bot", "There is no completed answer available to export."]
  ]);
  return;
 }

if (previous.item[8] !== true) {
 setConversation((prev) => [
  ...prev,
  [
   "bot",
   "The previous response cannot be exported because it is incomplete or does not contain sufficient information. Please generate a complete response and try again."
  ]
 ]);
 scrollToBottom();
 return;
}

 const exportSucceeded = await handleDownloadPdf(
 previous.item,
 previous.index
);

if (
 controller.signal.aborted ||
 activeRequestRef.current !== controller
) return;

setConversation((prev) => [
 ...prev,
 [
  "bot",
  exportSucceeded
   ? "Your previous response has been exported as a PDF. The download has started."
   : "Unable to export the previous response as PDF. Please try again."
 ]
]);

scrollToBottom();
return;
}

if (
 typeof intent.question !== "string" ||
 !intent.question.trim()
) {
 throw new Error("Intent classifier returned an empty question.");
}

if (
 intent.intent === "generate_pdf" &&
 (
  intent.format !== "pdf" ||
  intent.supported !== true
 )
) {
 throw new Error("Invalid PDF classification.");
}

if (
 intent.intent === "chat" &&
 intent.format !== "none"
) {
 throw new Error("Invalid chat classification.");
}

pdfRequested = intent.intent === "generate_pdf";
effectiveQuery = intent.question.trim();

// Continue with the existing RAG generation.
const res = await ragChat({
        pipeline_name: selectedPipeline,
 request_id: requestId,
 pipeline_owner_id: selectedPipelineOwnerId,
 query: effectiveQuery,
        top_k: parsedTopK,
        temperature: parsedTemperature,
        max_tokens: parsedToken,
        userid: userId,
        user_id: userId,
 }, controller.signal);

 if (activeRequestRef.current !== controller) return;

 const answer = res.data.response;
      const followupTurnId = `${Date.now()}-${Math.random()}`;
      const botReply = [
        "bot",
        answer,
        Array.isArray(res.data.illustrations) ? res.data.illustrations : [],
        [],
        followupTurnId,
 pdfRequested && res.data?.pdf_eligible === true,
 cleanQuery,
 res.data?.incomplete === true &&
 res.data?.incomplete_reason === "max_tokens",
 res.data?.pdf_eligible === true,
 ];

      setConversation((prev) => [...prev, botReply]);
      scrollToBottom();

      ragFollowups({
 pipeline_name: selectedPipeline,
 pipeline_owner_id: selectedPipelineOwnerId,
        query: effectiveQuery,
        answer,
        user_id: userId,
        userid: userId,
      })
        .then((followupRes) => {
          const suggestions = Array.isArray(followupRes.data?.suggestions)
            ? followupRes.data.suggestions
                .filter((s) => typeof s === "string" && s.trim() !== "")
                .slice(0, 3)
            : [];
          if (suggestions.length === 0) return;

          setConversation((prev) =>
            prev.map((item) => {
              if (item[0] === "bot" && item[4] === followupTurnId) {
                const next = [...item];
                next[3] = suggestions;
                return next;
              }
              return item;
            })
          );
          scrollToBottom();
        })
        .catch(() => {});
    } catch (error) {
  if (
   activeRequestRef.current !== controller ||
   controller.signal.aborted ||
   error?.code === "ERR_CANCELED"
  ) return;

  const errMsg =
   error?.response?.data?.error || "RAG chat request failed.";

  setConversation((prev) => [...prev, ["bot", errMsg]]);
 } finally {
  if (activeRequestRef.current === controller) {
   activeRequestRef.current = null;
   setLoading(false);
  }
 }
  };
 const currentUserId =
 typeof window !== "undefined"
 ? Number(window.localStorage.getItem("userid"))
 : null;


 const loadPipelineInfo = async (pipeline) => {
 const key = `${pipeline.owner_user_id}:${pipeline.pipeline_name}`;
 setPipelineInfoOpen(key);

 if (pipelineInfo[key] || pipelineInfoLoading === key) return;

 setPipelineInfoLoading(key);

 try {
 const response = await getRagPipelineDetails({
 user_id: currentUserId,
 pipeline_name: pipeline.pipeline_name,
 pipeline_owner_id: pipeline.owner_user_id
 });

 setPipelineInfo((previous) => ({
 ...previous,
 [key]: response.data
 }));
 } catch (error) {
 message.error(
 error?.response?.data?.error ||
 "Unable to load pipeline information."
 );
 } finally {
 setPipelineInfoLoading((previous) =>
 previous === key ? null : previous
 );
 }
 };

 const loadFileSummary = async (pipeline, filename) => {
 const key = `${pipeline.owner_user_id}:${pipeline.pipeline_name}:${filename}`;

 if (fileSummaries[key] || fileSummaryLoading[key]) return;

 setFileSummaryLoading((previous) => ({
 ...previous,
 [key]: true
 }));

 try {
 const response = await getRagPipelineFileSummary({
 user_id: currentUserId,
 pipeline_owner_id: pipeline.owner_user_id,
 pipeline_name: pipeline.pipeline_name,
 filename
 });

 setFileSummaries((previous) => ({
 ...previous,
 [key]: response.data?.summary || "Summary unavailable."
 }));
 } catch (error) {
 setFileSummaries((previous) => ({
 ...previous,
 [key]: "Unable to load summary."
 }));
 } finally {
 setFileSummaryLoading((previous) => ({
 ...previous,
 [key]: false
 }));
 }
 };

 const renderPipelineInfo = (pipeline) => {
 const key = `${pipeline.owner_user_id}:${pipeline.pipeline_name}`;
 const details = pipelineInfo[key];
 const isLoading = pipelineInfoLoading === key;
 const expanded = Boolean(expandedSummaries[key]);
 const summary = details?.content_summary || "Summary unavailable.";

 return (
 <div
 style={{
 // PIPELINE_COMPACT_POPOVER_V1
 // PIPELINE_INFO_THEME_V2
 position: "relative",
 width: 300,
 padding: 4,
 borderRadius: designToken.borderRadiusLG,
 background: designToken.colorFillQuaternary,
 maxWidth: "calc(100vw - 32px)",
 maxHeight: "min(420px, calc(100vh - 160px))",
 overflowY: "auto",
 color: designToken.colorText
 }}
 onClick={(event) => event.stopPropagation()}
 >
 <div
 style={{
 position: "absolute",
 top: 8,
 right: 8,
 zIndex: 2
 }}
 >
 <Button
 type="text"
 size="small"
 icon={<CloseOutlined />}
 aria-label="Close pipeline information"
 title="Close"
 onClick={(event) => {
 event.preventDefault();
 event.stopPropagation();
 setPipelineInfoOpen(null);
 }}
 />
 </div>


 {isLoading ? (
 <div style={{ padding: 20, textAlign: "center" }}>
 <Spin size="small" />
 <div style={{ marginTop: 8 }}>
 <Text type="secondary">Loading pipeline details...</Text>
 </div>
 </div>
 ) : details ? (
 <Space
 direction="vertical"
 size={12}
 style={{ width: "100%", marginTop: 14 }}
 >
 <div>
 <Text type="secondary">Pipeline Name</Text>
 <div><Text strong>{details.pipeline_name}</Text></div>
 </div>

 <div>
 <Text type="secondary">Created By</Text>
 <div>
 <Text>
 {details.creator_name || "Unknown"}
 {" (User ID: "}
 {details.creator_user_id}
 {")"}
 </Text>
 </div>
 </div>

 <div>
 <Text type="secondary">Created On</Text>
 <div>
 <Text>
 {details.created_on
 ? new Date(details.created_on).toLocaleString()
 : "Not available"}
 </Text>
 </div>
 </div>

 <div>
 <Text type="secondary">Uploaded Files & Summaries</Text>

 {(details.uploaded_files || []).length > 0 ? (
 <div style={{ marginTop: 8 }}>
 {details.uploaded_files.map((filename) => {
 const fileKey = `${pipeline.owner_user_id}:${pipeline.pipeline_name}:${filename}`;
 const expanded = Boolean(expandedSummaries[fileKey]);
 const loadingSummary = Boolean(fileSummaryLoading[fileKey]);
 const summary = fileSummaries[fileKey];

 return (
 <div
 key={fileKey}
 style={{
 background: designToken.colorBgContainer,
 border: `1px solid ${designToken.colorBorderSecondary}`,
 borderRadius: designToken.borderRadiusLG,
 padding: "8px 10px",
 marginBottom: 8
 }}
 >
 <Button
 type="text"
 block
 style={{
 display: "flex",
 justifyContent: "space-between",
 alignItems: "center",
 padding: "4px 2px",
 height: "auto",
 color: designToken.colorText,
 textAlign: "left",
 whiteSpace: "normal"
 }}
 onClick={(event) => {
 event.stopPropagation();

 setExpandedSummaries({
 [fileKey]: !expanded
 });

 if (!expanded) {
 loadFileSummary(pipeline, filename);
 }
 }}
 >
 <span style={{ overflowWrap: "anywhere", flex: 1 }}>
 {filename}
 </span>
 <DownOutlined
 rotate={expanded ? 180 : 0}
 style={{ marginLeft: 8 }}
 />
 </Button>

 {expanded && (
 <div
 style={{
 padding: "8px 4px",
 color: designToken.colorTextSecondary,
 fontSize: 13,
 lineHeight: 1.5
 }}
 >
 {loadingSummary ? (
 <Space size={8}>
 <Spin size="small" />
 <span>Generating summary...</span>
 </Space>
 ) : (
 summary || "Summary unavailable."
 )}
 </div>
 )}
 </div>
 );
 })}
 </div>
 ) : (
 <Text>Not available</Text>
 )}
 </div>
 </Space>
 ) : (
 <Text type="secondary">
 Pipeline information is unavailable.
 </Text>
 )}
 </div>
 );
 };

 const pipelineMenuItems =
 ragdropdown.length === 0
 ? [{ key: "none", disabled: true, label: "No RAG pipelines" }]
 : ragdropdown.map((pipeline) => {
 const ownerId = pipeline.owner_user_id;
 const name = pipeline.pipeline_name;

 const label = name;

 const selectPipeline = () => {
 setDocument(name);
 setSelectedPipelineOwnerId(ownerId);
 setPipelineInfoOpen(null);
 setPipelineDropdownOpen(false);
 };

 return {
 key: `${ownerId}:${name}`,
 label: (
 <div style={{
 display: "flex",
 justifyContent: "space-between",
 alignItems: "center",
 gap: 12
 }}>
 <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>
 {label}
 </span>
 <Popover
 trigger="click"
 placement="left"
 autoAdjustOverflow={true}
 classNames={{ root: "kortex-pipeline-info-popover" }}
 open={pipelineInfoOpen === `${ownerId}:${name}`}
 onOpenChange={(open) => {
 if (open) loadPipelineInfo(pipeline);
 else setPipelineInfoOpen(null);
 }}
 content={renderPipelineInfo(pipeline)}
 getPopupContainer={() => window.document.body}
 >
 <Button
 type="text"
 size="small"
 aria-label={`Information about ${name}`}
 icon={<InfoCircleOutlined />}
 onClick={(event) => {
 event.preventDefault();
 event.stopPropagation();
 }}
 />
 </Popover>
 <Button
 type="text"
 size="small"
 danger
 icon={<DeleteOutlined />}
 onClick={(event) => {
 event.stopPropagation();
 handleDeletePipeline(pipeline);
 }}
 />
 </div>
 ),
 onClick: (menuInfo) => {
 const target = menuInfo.domEvent?.target;

 if (
 target instanceof Element &&
 target.closest("button")
 ) {
 return;
 }

 selectPipeline();
 }
 };
 });


  return (
    <div>
      <PageHeroBanner
        title="Model Optimization"
        backgroundImage="/modeloptimization.png"
        tabs={getModelOptimizationTabs(hasPage)}
        activeKey="chat"
      />

      {!hasPage("chat") ? (
        <NoPermissionsState />
      ) : (
        <Row gutter={[16, 16]}>
          <Col xs={24} lg={isChatExpanded ? 24 : 18}>
            <Card
              style={{ display: "flex", flexDirection: "column", height: isChatExpanded
 ? "clamp(520px, calc(100vh - 210px), 900px)"
 : "clamp(460px, 64vh, 680px)" }}
              styles={{ body: { flex: 1, display: "flex", flexDirection: "column", padding: 0, minHeight: 0 } }}
            >
              <div
                style={{
                  padding: "12px 20px",
                  borderBottom: "1px solid var(--kortex-border)",
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 12,
                }}
              >
                <Space>
                  <Avatar src="/bot-img.svg" size={36} />
                  <div>
                    <Text strong style={{ display: "block" }}>RAG Assistant</Text>
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      Search and explore your RAG documents
                    </Text>
                  </div>
                </Space>
                <Space size={8}>
 <Tag color={document ? "success" : "default"}>
 {document || "No pipeline selected"}
 </Tag>
 {document && (
 <Button
 type="text"
 size="small"
 icon={isChatExpanded
 ? <FullscreenExitOutlined />
 : <FullscreenOutlined />}
 aria-label={isChatExpanded ? "Restore chat" : "Expand chat"}
 title={isChatExpanded ? "Restore chat" : "Expand chat"}
 onClick={() => setIsChatExpanded((previous) => !previous)}
 />
 )}
 </Space>
              </div>

              <div style={{ flex: 1, overflowY: "auto", padding: 20, display: "flex", flexDirection: "column", gap: 14 }}>
                {conversation.length === 0 && !loading && (
                  <div style={{ margin: "auto", textAlign: "center", maxWidth: 460 }}>
                    <img src="/bot-img.svg" alt="Assistant" width={48} height={48} />
                    <Title level={4} style={{ marginTop: 12 }}>Hi, how can I assist you?</Title>
                    <Text type="secondary">
                      Choose a RAG pipeline, then ask a question about the content in your documents.
                    </Text>
                    
                  </div>
                )}

                {conversation.map((item, idx) =>
                  item[0] === "bot" ? (
                    <BotReplyBubble
                      key={idx}
                      text={item[1]}
                      illustrations={item[2]}
                      suggestions={item[3]}
 pdfRequested={item[5] === true}
 tokenLimitReached={item[7] === true}
 pdfDownloading={pdfDownloadingId === idx}
 onDownloadPdf={() => handleDownloadPdf(item, idx)}
 onSelectSuggestion={(s) => setQuery(s)}
                    />
                  ) : (
                    <UserQueryBubble key={idx} text={item[1]} />
                  )
                )}

                {loading && (
                  <Space>
                    <img src="/bot-img.svg" alt="Bot" width={36} height={36} />
                    <Spin size="small" />
                    <Text type="secondary">Generating response...</Text>
                  </Space>
                )}
                <div ref={messagesEndRef} />
              </div>

              <div style={{ padding: "12px 20px", borderTop: "1px solid var(--kortex-border)" }}>
                {loading ? (
 <div
  style={{
   position: "relative",
   width: "100%"
  }}
 >
  <Input
   size="large"
   value={query}
   onChange={(e) => setQuery(e.target.value)}
   placeholder={
    document
     ? `Ask ${document} a question...`
     : "Select a pipeline, then ask a question..."
   }
   onPressEnter={() => { if (!loading) handleQuery(); }}
   style={{
    width: "100%",
    height: 56,
    paddingRight: 60,
    borderRadius: 16
   }}
  />
  <Button
   type="primary"
   shape="circle"
   icon={
    <span
     aria-hidden="true"
     style={{
      display: "block",
      width: 12,
      height: 12,
      backgroundColor: "currentColor",
      borderRadius: 2
     }}
    />
   }
   aria-label="Stop Generating"
   title="Stop Generating"
   onClick={handleStopGenerating}
   style={{
    position: "absolute",
    right: 8,
    top: "50%",
    transform: "translateY(-50%)",
    width: 40,
    height: 40,
    minWidth: 40,
    padding: 0,
    color: designToken.colorTextLightSolid,
    backgroundColor: designToken.colorPrimary,
    borderColor: designToken.colorPrimary,
    borderRadius: "50%",
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center"
   }}
  />
 </div>
) : (
 <Space.Compact className="kortex-rag-chat-input" style={{ width: "100%" }}>
  <Input
   size="large"
   value={query}
   onChange={(e) => setQuery(e.target.value)}
   placeholder={
    document
     ? `Ask ${document} a question...`
     : "Select a pipeline, then ask a question..."
   }
   onPressEnter={() => { if (!loading) handleQuery(); }}
  />
  <Button
   type="primary"
   size="large"
   icon={<SendOutlined />}
   onClick={handleQuery}
  >
   Send
  </Button>
 </Space.Compact>
)}
              </div>
            </Card>
          </Col>

          {!isChatExpanded && (
 <Col xs={24} lg={6}>
            <Card title={<Space><SettingOutlined />Settings</Space>}>
              <Space direction="vertical" style={{ width: "100%" }} size={16}>
                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>RAG Pipeline</Text>
                  <Dropdown
 open={pipelineDropdownOpen}
 onOpenChange={(open) => {
 setPipelineDropdownOpen(open);

 if (!open) {
 setPipelineInfoOpen(null);
 }
 }}
 menu={{
 items: pipelineMenuItems,
 style: {
 maxHeight: "none",
 height: "auto",
 overflow: "visible"
 }
 }}
 trigger={["click"]}
 placement="bottomRight"
 popupRender={(menus) => (
 <div
 style={{
 maxHeight: 300,
 overflowY: "auto",
 overflowX: "hidden",
 background: designToken.colorBgElevated,
 border: `1px solid ${designToken.colorBorderSecondary}`,
 borderRadius: designToken.borderRadiusLG,
 boxShadow: designToken.boxShadowSecondary
 }}
 >
 {menus}
 </div>
 )}
 >
 <Button block style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ overflow: "hidden", textOverflow: "ellipsis" }}>
                        {document || "Select RAG pipeline"}
                      </span>
                      <DownOutlined />
                    </Button>
                  </Dropdown>
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Top k</Text>
                  <InputNumber
                    style={{ width: "100%" }}
                    min={1}
                    max={20}
                    step={1}
                    value={topk}
                    onChange={(val) => setTopk(val)}
                  />
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Max tokens</Text>
                  <InputNumber
                    style={{ width: "100%" }}
                    min={1}
                    max={2048}
                    step={1}
                    value={token}
                    onChange={(val) => setToken(val)}
                  />
                </div>

                <div>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Temperature</Text>
                  <InputNumber
                    style={{ width: "100%" }}
                    min={0}
                    max={2}
                    step={0.1}
                    value={temperature}
                    onChange={(val) => setTemperature(val)}
                  />
                </div>
              </Space>
            </Card>
          </Col>
 )}
        </Row>
      )}
    </div>
  );
}
