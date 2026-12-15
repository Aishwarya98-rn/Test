import React, { useEffect, useRef, useState } from "react";
import { Button, Card, Col, Input, Row, Select, Space, Tag, Typography, message } from "antd";
import { UploadOutlined } from "@ant-design/icons";
import { getRagPrompts, ragPipeline1, uploadRagDocumentEncrypt } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { FormFieldLabel } from "@/components/molecules/FormFieldLabel";

const { TextArea } = Input;
const { Text } = Typography;

const RAG_STEPS = [
  { key: 0, label: "Document Loader", icon: "/document-icon.svg" },
  { key: 1, label: "Text Embedder", icon: "/text-embedder-icon.svg" },
  { key: 2, label: "Vector Database / Retriever", icon: "/db-icon.svg" },
  { key: 3, label: "Prompt Builder", icon: "/prompt-icon.svg" },
  { key: 4, label: "LLM", icon: "/llm-model-icon.svg" },
  { key: 5, label: "Output", icon: "/output-icon.svg" },
];


const RAG_ALLOWED_EXTENSIONS = new Set([
 ".pdf", ".csv", ".docx", ".xls", ".txt"
]);

const RAG_MAX_FILE_SIZE = 20 * 1024 * 1024;

const validateRagFiles = (files) => {
 const names = new Set();

 for (const file of files) {
  const name = String(file.name || "");
  const dot = name.lastIndexOf(".");
  const extension = dot >= 0
   ? name.slice(dot).toLowerCase()
   : "";

  if (!RAG_ALLOWED_EXTENSIONS.has(extension)) {
   return `Unsupported file type: ${name}. Allowed formats: PDF, CSV, DOCX, XLS, TXT.`;
  }

  if (file.size > RAG_MAX_FILE_SIZE) {
   return `${name} exceeds the 20 MB file size limit.`;
  }

  if (file.size === 0) {
   return `${name} is empty and cannot be uploaded.`;
  }

  const key = name.toLowerCase();

  if (names.has(key)) {
   return `Duplicate filename: ${name}.`;
  }

  names.add(key);
 }

 return null;
};

export function RagPipelinePage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(2, user_id);
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    query: null,
    template_name: null,
    prompt_owner_id: null,
    prompt_user_adm: null,
    chunksize: 1000,
    chunkoverlap: 20,
    embedder_model: "Hugging Face",
    similarityfunction: null,
    normalizeembeddings: null,
    embedder_model_name: "all-MiniLM-L6-v2",
    embedder_api_key: null,
    vectordb: "pgvector",
    pipelinename: null,
    role_aware_enabled: false,
    llmodel: "Huggingface",
    model_name: "/home/azureuser/model/Qwen_Qwen2-1.5B-Instruct_model",
    llm_apitoken: "",
    userid: null,
  });

  const [ragfileList, setRagfileList] = useState([]);
  const [templates, setTemplates] = useState([]);
  const [answer, setAnswer] = useState("");
  const [tab, setTab] = useState(0);
  const [loading, setLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [fileId, setFileId] = useState("");
  const [documentPath, setDocumentPath] = useState("");
  const [executeRAGOne, setExecuteRAGOne] = useState(false);

  useEffect(() => {
    const uid = localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null;
    getRagPrompts({ user_id: uid })
      .then((res) => setTemplates(res.data?.message || []))
      .catch(() => {});
  }, []);

  if (permLoading) return <LoadingSpinner />;

  const uploadFile = () => {
    if (ragfileList.length === 0) {
      message.warning("Input Valid File");
      return;
    }
    if (!formData.pipelinename) {
      message.warning("Enter pipeline name");
      return;
    }
    const validationError = validateRagFiles(ragfileList);

 if (validationError) {
  message.error(validationError, 5);
  return;
 }

 setFileId("");
 setDocumentPath("");

 const newData = new FormData();
    ragfileList.forEach((f) => newData.append("file", f));
    newData.append("pipelinename", formData.pipelinename);
    newData.append("userid", localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null);
    newData.append("user_id", parseInt(localStorage.getItem("userid"), 10));

    setUploading(true);
    uploadRagDocumentEncrypt(newData)
      .then((res) => {
  if (
   res.data?.status === "error" ||
   !res.data?.file_id
  ) {
   throw new Error(
    res.data?.error || "File upload was unsuccessful."
   );
  }

  setFileId(res.data.file_id);
        setDocumentPath(res.data.document_path || "");
        message.success(res.data.message);
      })
      .catch((error) => {
  const serverError = error?.response?.data?.error;
  const errorMessage =
   typeof serverError === "string" && serverError.trim()
    ? serverError
    : error?.message || "File upload failed. Please try again.";

  setFileId("");
  setDocumentPath("");
  message.error(errorMessage, 5);
 })
      .finally(() => setUploading(false));
  };

  const checkFields = (targetTab) => {
    if (targetTab === 1) {
      if (!formData.pipelinename) {
        message.warning("RAG Pipeline Name Required!");
        return false;
      }
      if (ragfileList.length === 0) {
        message.warning("Add RAG file first!");
        return false;
      }
      if (!fileId) {
        message.warning("Upload RAG file first!");
        return false;
      }
    }
    if (targetTab === 2) {
      if (!formData.embedder_model) {
        message.warning("Embedding Model Required!");
        return false;
      }
      if (!formData.embedder_model_name) {
        message.warning("Embedder Model Name Required!");
        return false;
      }
    }
    if (targetTab === 3 && !formData.vectordb) {
      message.warning("Vector DB Required!");
      return false;
    }
    if (targetTab === 4 && !formData.template_name) {
      message.warning("Template Required!");
      return false;
    }
    if (targetTab === 5) {
      if (!formData.llmodel) {
        message.warning("LLM Model Required!");
        return false;
      }
      if (!formData.model_name) {
        message.warning("Model Name Required!");
        return false;
      }
      if (!formData.llm_apitoken) {
        message.warning("LLM API Token Required!");
        return false;
      }
    }
    setTab(targetTab);
    if (targetTab === 5 && !executeRAGOne) {
      message.success("Pipeline Executed Successfully!");
      setExecuteRAGOne(true);
    }
    return true;
  };

  const executeRAGOneSub = () => {
    for (let step = 1; step <= 5; step += 1) {
      if (!checkFields(step)) {
        setTab(step - 1);
        return;
      }
    }
  };

  const executeRAG = () => {
    for (let step = 1; step <= 5; step += 1) {
      if (!checkFields(step)) {
        setTab(step - 1);
        return;
      }
    }
    if (!formData.query) {
      message.warning("Query Required !");
      return;
    }

    const payload = {
      ...formData,
      userid: localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null,
      user_id: parseInt(localStorage.getItem("userid"), 10),
      chunkoverlap: parseInt(formData.chunkoverlap, 10),
      chunksize: parseInt(formData.chunksize, 10),
      document_path: documentPath,
    };

    setLoading(true);
    ragPipeline1(payload)
      .then((res) => {
        setAnswer(res.data.response || "");
        message.success("Success");
      })
      .catch((e) => message.error(e?.message || "RAG execution failed"))
      .finally(() => setLoading(false));
  };

  const handleField = (name, value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const selectedTemplateIndex =
    formData.prompt_owner_id === null
      ? ""
      : templates.findIndex(
          (t) =>
            t.prompt_template_name === formData.template_name &&
            t.prompt_owner_id === formData.prompt_owner_id &&
            t.prompt_user_adm === formData.prompt_user_adm
        );

  return (
    <div>
      <PageHeroBanner
        title="Model Optimization"
        backgroundImage="/modeloptimization.png"
        tabs={getModelOptimizationTabs(hasPage)}
        activeKey="rag"
      />

      {!hasPage("RAG pipeline") ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={16}>
          <Card>
            <Row gutter={[16, 16]}>
              <Col xs={24} md={12}>
                <FormFieldLabel label="RAG Pipeline Name" />
                <Input
                  placeholder="Pipeline Name"
                  value={formData.pipelinename || ""}
                  onChange={(e) => handleField("pipelinename", e.target.value)}
                />
              </Col>
              <Col xs={24} md={12}>
                <FormFieldLabel label="RAG Pipeline Description" />
                <Input placeholder="Retrieval Augmented Generation For Below Files" />
              </Col>
            </Row>
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={8}>
              <Space direction="vertical" style={{ width: "100%" }} size={10}>
                {RAG_STEPS.map((step) => {
                  const active = tab === step.key;
                  return (
                    <Button
                      key={step.key}
                      block
                      size="large"
                      type={active ? "primary" : "default"}
                      onClick={() => setTab(step.key)}
                      style={{
                        height: 56,
                        justifyContent: "flex-start",
                        gap: 14,
                        paddingLeft: 20,
                      }}
                    >
                      <img
                        src={step.icon}
                        alt=""
                        width={24}
                        height={24}
                        style={{ filter: active ? "brightness(0) invert(1)" : undefined }}
                      />
                      <span>{step.label}</span>
                    </Button>
                  );
                })}
              </Space>
            </Col>

            <Col xs={24} lg={16}>
              <Card>
                {tab === 0 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>

                    <div>
                      <FormFieldLabel
                        label="File Upload"
                        helper="Max Size: 20MB • File Types: .pdf/.csv/.docx/.xls/.txt"
                      />
                      <Space wrap>
                        <input
                          ref={fileInputRef}
                          type="file"
 accept=".pdf,.csv,.docx,.xls,.txt"
                          multiple
                          onChange={(e) => {
                            const files = Array.from(e.target.files || []);
 const combinedFiles = [...ragfileList, ...files];
 const validationError = validateRagFiles(combinedFiles);

 if (validationError) {
  message.error(validationError, 5);
  e.target.value = "";
  return;
 }

 setRagfileList(combinedFiles);
 setFileId("");
 setDocumentPath("");
                            e.target.value = "";
                          }}
                        />
                        <Button type="primary" icon={<UploadOutlined />} loading={uploading} onClick={uploadFile}>
                          Upload
                        </Button>
                      </Space>
                    </div>

                    <Row gutter={16}>
                      <Col xs={24} sm={12}>
                        <FormFieldLabel label="Data Encryption standard" />
                        <Select
                          style={{ width: "100%" }}
                          defaultValue="AES"
                          options={[
                            { value: "Select", label: "Select" },
                            { value: "AES", label: "AES" },
                            { value: "RSA", label: "RSA" },
                            { value: "Triple DES", label: "Triple DES" },
                          ]}
                        />
                      </Col>
                      <Col xs={24} sm={12}>
                        <FormFieldLabel label="Connection with DBs" />
                        <Input placeholder="None" />
                      </Col>
                    </Row>

                    <Row gutter={16}>
                      <Col xs={24} sm={12}>
                        <FormFieldLabel label="Chunk Size" />
                        <Input
                          type="number"
                          value={formData.chunksize}
                          onChange={(e) => handleField("chunksize", e.target.value)}
                        />
                      </Col>
                      <Col xs={24} sm={12}>
                        <FormFieldLabel label="Chunk Overlap" />
                        <Input
                          type="number"
                          value={formData.chunkoverlap}
                          onChange={(e) => handleField("chunkoverlap", e.target.value)}
                        />
                      </Col>
                    </Row>

                    <div>
                      <Text strong style={{ display: "block", marginBottom: 8 }}>Content Added</Text>
                      <Space wrap>
                        {ragfileList.map((file, index) => (
                          <Tag
                            key={`${file.name}-${index}`}
                            closable
                            color="blue"
                            onClose={() => {
  setRagfileList((prev) => prev.filter((_, i) => i !== index));
  setFileId("");
  setDocumentPath("");
 }}
                          >
                            {file.name}
                          </Tag>
                        ))}
                      </Space>
                    </div>

                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" onClick={() => checkFields(1)}>
                        Next
                      </Button>
                    </div>
                  </Space>
                )}

                {tab === 1 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div>
                      <FormFieldLabel label="Embedding Model" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.embedder_model}
                        onChange={(val) => handleField("embedder_model", val)}
                        options={[
                          { value: "Select", label: "Select" },
                          { value: "Hugging Face", label: "Hugging Face" },
                          { value: "OpenAI", label: "OpenAI" },
                        ]}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Embedder API Key" />
                      <Input
                        placeholder="None"
                        value={formData.embedder_api_key || ""}
                        onChange={(e) => handleField("embedder_api_key", e.target.value)}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Embedder Model Name" />
                      <Input
                        placeholder="Enter Model Name"
                        value={formData.embedder_model_name}
                        onChange={(e) => handleField("embedder_model_name", e.target.value)}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Similarity Function" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.similarityfunction || "Select"}
                        onChange={(val) => handleField("similarityfunction", val)}
                        options={[
                          { value: "Select", label: "Select" },
                          { value: "cosine", label: "cosine" },
                          { value: "Manhattan", label: "Manhattan" },
                          { value: "Euclidean", label: "Euclidean" },
                        ]}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Normalize Embeddings" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.normalizeembeddings || "select"}
                        onChange={(val) => handleField("normalizeembeddings", val)}
                        options={[
                          { value: "select", label: "select" },
                          { value: "True", label: "True" },
                          { value: "False", label: "False" },
                        ]}
                      />
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" onClick={() => checkFields(2)}>
                        Next
                      </Button>
                    </div>
                  </Space>
                )}

                {tab === 2 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div>
                      <FormFieldLabel label="Vector DB" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.vectordb}
                        onChange={(val) => handleField("vectordb", val)}
                        options={[
                          { value: "Select", label: "Select" },
                          { value: "pgvector", label: "pgvector" },
                          { value: "chroma", label: "chroma" },
                          { value: "faiss", label: "faiss" },
                        ]}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="K (Top K)" />
                      <Input placeholder="3" />
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" onClick={() => checkFields(3)}>
                        Next
                      </Button>
                    </div>
                  </Space>
                )}

                {tab === 3 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div>
                      <FormFieldLabel label="Select Template" />
                      <Select
                        style={{ width: "100%" }}
                        value={selectedTemplateIndex === -1 ? "" : selectedTemplateIndex}
                        onChange={(val) => {
                          if (val === "") {
                            setFormData((prev) => ({
                              ...prev,
                              template_name: null,
                              prompt_owner_id: null,
                              prompt_user_adm: null,
                            }));
                            return;
                          }
                          const selected = templates[Number(val)];
                          setFormData((prev) => ({
                            ...prev,
                            template_name: selected.prompt_template_name,
                            prompt_owner_id: selected.prompt_owner_id,
                            prompt_user_adm: selected.prompt_user_adm,
                          }));
                        }}
                        options={[
                          { value: "", label: "Select" },
                          ...templates.map((t, idx) => ({
                            value: idx,
                            label: t.prompt_template_name,
                          })),
                        ]}
                      />
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" onClick={() => checkFields(4)}>
                        Next
                      </Button>
                    </div>
                  </Space>
                )}

                {tab === 4 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div>
                      <FormFieldLabel label="LLM Model" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.llmodel}
                        onChange={(val) => handleField("llmodel", val)}
                        options={[
                          { value: "Select", label: "Select" },
                          { value: "Huggingface", label: "Huggingface" },
                          { value: "Local", label: "Local" },
                        ]}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Model Name" />
                      <Select
                        style={{ width: "100%" }}
                        value={formData.model_name}
                        onChange={(val) => handleField("model_name", val)}
                        options={[
                          {
                            value: "/home/azureuser/model/Qwen_Qwen2-1.5B-Instruct_model",
                            label: "Qwen2 1.5B Instruct",
                          },
                        ]}
                      />
                    </div>
                    <Row gutter={12}>
                      <Col span={8}>
                        <FormFieldLabel label="Max New Tokens" />
                        <Input placeholder="256" />
                      </Col>
                      <Col span={8}>
                        <FormFieldLabel label="Top K" />
                        <Input placeholder="3" />
                      </Col>
                      <Col span={8}>
                        <FormFieldLabel label="Temperature" />
                        <Input placeholder="0.5" />
                      </Col>
                    </Row>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" onClick={executeRAGOneSub}>
                        Execute
                      </Button>
                    </div>
                  </Space>
                )}

                {tab === 5 && (
                  <Space direction="vertical" style={{ width: "100%" }} size={14}>
                    <div>
                      <FormFieldLabel
                        label="Query"
                        tooltip="RAG pipeline executed once, for multiple queries switch to chat section after query execution and select same RAG pipeline name."
                      />
                      <TextArea
                        rows={3}
                        placeholder="Enter query"
                        value={formData.query || ""}
                        onChange={(e) => handleField("query", e.target.value)}
                      />
                    </div>
                    <div>
                      <FormFieldLabel label="Answer" />
                      <TextArea rows={8} value={answer} disabled />
                    </div>
                    <div style={{ display: "flex", justifyContent: "flex-end" }}>
                      <Button type="primary" loading={loading} onClick={executeRAG}>
                        Execute
                      </Button>
                    </div>
                  </Space>
                )}
              </Card>
            </Col>
          </Row>
        </Space>
      )}
    </div>
  );
}
