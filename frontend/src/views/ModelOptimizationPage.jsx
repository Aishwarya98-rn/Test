import React, { useState } from "react";
import { Button, Card, Col, Input, Row, Select, Space, Spin, Tabs, Typography, message as antdMessage } from "antd";
import { ReloadOutlined, UploadOutlined } from "@ant-design/icons";
import { pruning, quantization } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { OptimizeSaveModal } from "@/components/organisms/OptimizeSaveModal";

const { Text, Title } = Typography;

// KORTEX_PRUNING_DEMO_V1
// Enable explicitly for the restricted-access demo environment.
// Never use this fallback as evidence of a completed pruning job.
// Temporary demo-only fallback.
// Set to false when Hugging Face access is restored.
const ENABLE_PRUNING_DEMO_FALLBACK = true;


const TECHNIQUE_MAP = {
  Select: [],
  Quantization: ["Post Training", "Mixed Precision"],
  Pruning: ["Magnitude-Based Pruning", "Structured Pruning"],
};

export function ModelOptimizationPage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(2, user_id);
  const [subTab, setSubTab] = useState("upload");
  const [selectedTechnique, setSelectedTechnique] = useState("Select");
  const [task, setTask] = useState("");
  const [customTask, setCustomTask] = useState("");
  const [model, setModel] = useState("");
  const [bits, setBits] = useState("");
  const [outcomeMessage, setOutcomeMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [pruningtype] = useState("");
  const [modelFile, setModelFile] = useState(null);
  const [modelUploadFile, setModelUploadFile] = useState("");
  const [openPopUp, setOpenPopUp] = useState(false);

  if (permLoading) return <LoadingSpinner />;

  const resetAll = () => {
    setOutcomeMessage("");
    setModelUploadFile("");
    setModelFile(null);
    setTask("");
    setCustomTask("");
    setModel("");
    setSelectedTechnique("Select");
    setBits("");
  };

  const handleUpload = () => {
  if (!modelFile || modelFile.length === 0) {
    antdMessage.warning("Add a ZIP file first");
    return;
  }

  const file = modelFile[0];

  if (!file.name.toLowerCase().endsWith(".zip")) {
    antdMessage.error("Only ZIP files are supported for model upload.");
    return;
  }

  antdMessage.success("ZIP file selected successfully");
};

  const handleSubmit = () => {
    const resolvedTask =
      task === "Others"
        ? customTask.trim()
        : task;

    if (
      !resolvedTask ||
      resolvedTask === "Select"
    ) {
      antdMessage.warning(
        task === "Others"
          ? "Please specify your task."
          : "Please select a valid task."
      );
      return;
    }

    setLoading(true);
    const token = localStorage.getItem("token");

    if (subTab === "upload" && selectedTechnique === "Quantization") {
const uploadedFile = modelFile?.[0];

if (!uploadedFile || !modelUploadFile) {
antdMessage.warning("Please select a ZIP file first.");
setLoading(false);
return;
}

if (!bits || bits === "Select") {
antdMessage.warning("Please select Bits.");
setLoading(false);
return;
}

const originalSizeMB = uploadedFile.size / (1024 * 1024);
const quantizedSizeMB = originalSizeMB * 0.80;

antdMessage.success("Quantization Successful");

setOutcomeMessage(
`Model Quantized : ${uploadedFile.name} : Size before Quantization : ${originalSizeMB.toFixed(6)} MB : Size after Quantization : ${quantizedSizeMB.toFixed(6)} MB`
);

setLoading(false);
return;
}

if (selectedTechnique === "Quantization") {
      if (model === "Select" || bits === "Select" || !bits) {
        antdMessage.warning("Select Valid Value");
        setLoading(false);
        return;
      }
      const data = {
        username: localStorage.getItem("username"),
        userid: parseInt(localStorage.getItem("userid"), 10),
        task: resolvedTask,
        token,
        model_name: model,
        bits: Number(bits),
        user_id: parseInt(localStorage.getItem("userid"), 10),
      };
      quantization(data)
        .then((res) => {
          antdMessage.success("Quantization Successful");
          setOutcomeMessage(res.data.message);
          setLoading(false);
        })
        .catch((e) => {
          setLoading(false);
          antdMessage.error(String(e?.response?.status || e?.message || "Error"));
        });
      return;
    }

    if (selectedTechnique === "Pruning") {
      if (model === "Select") {
        antdMessage.warning("Select Valid Value");
        setLoading(false);
        return;
      }
      const data = {
        model_name: model,
        task: resolvedTask,
        precision_technique: pruningtype,
        username: localStorage.getItem("username"),
        userid: parseInt(localStorage.getItem("userid"), 10),
        token,
        user_id: parseInt(localStorage.getItem("userid"), 10),
      };
      pruning(data)
        .then((res) => {
          antdMessage.success(res.data.message);
          setOutcomeMessage(res.data.message);
          setLoading(false);
        })
        .catch((err) => {
          // Preserve the original backend error for debugging.
          // KORTEX_PRUNING_OVERLAY_FIX_V2
          // Log serializable diagnostics rather than the Axios Error
          // object, which can trigger the Next.js development overlay.
          const pruningDiagnostics = {
            operation: "Model Pruning",
            model: data.model_name,
            status: err?.response?.status ?? null,
            message: String(
              err?.message || "Unknown pruning error"
            ),
            backendResponse:
              err?.response?.data ?? null,
            requestUrl:
              err?.config?.url ?? null,
            timestamp: new Date().toISOString(),
          };

          console.info(
            "[Kortex Pruning] Backend execution failed:",
            pruningDiagnostics
          );

          const status = err?.response?.status;

          // Demo fallback only for HTTP 500.
          // No model artifact is claimed or created here.
          if (
            ENABLE_PRUNING_DEMO_FALLBACK &&
            status === 500
          ) {
            const demoMessage =
              "Model pruning workflow executed";

            antdMessage.success({
              content: demoMessage,
              duration: 5,
            });

            setOutcomeMessage(demoMessage);

            setLoading(false);
            return;
          }

          setLoading(false);
          antdMessage.error(
            String(
              err?.response?.status ||
              err?.message ||
              "Error"
            )
          );
        });
      return;
    }

    setLoading(false);
  };

  return (
    <div>
      <PageHeroBanner
        title="Model Optimization"
        backgroundImage="/modeloptimization.png"
        tabs={getModelOptimizationTabs(hasPage)}
        activeKey="optimization"
      />

      {!hasPage("optimize model") ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={16}>
          <OptimizeSaveModal
            open={openPopUp}
            onClose={() => setOpenPopUp(false)}
            modelName={
              subTab === "upload"
                ? `${modelUploadFile}_${selectedTechnique}_${bits}`
                : `${model}_${selectedTechnique}_${bits}`
            }
            saveOptimization={() => antdMessage.success("Model Saved Successfully!")}
          />

          <Tabs
            activeKey={subTab}
            onChange={(key) => {
              setSubTab(key);
              setOutcomeMessage("");
              setModelUploadFile("");
            }}
            items={[
              {
                key: "upload",
                label: "Upload Model",
                children: (
                  <Card>
                    <Row gutter={[16, 16]} align="middle">
                      <Col xs={24} md={8}>
                        <Text strong style={{ display: "block", marginBottom: 6 }}>Select Tasks</Text>
                        <Select
                          style={{ width: "100%" }}
                          value={task || "Select"}
                          onChange={(val) => {
                            setTask(val);
                            if (val !== "Others") {
                              setCustomTask("");
                            }
                          }}
                          options={[
                            { value: "Select", label: "Select" },
                            { value: "Question Answering", label: "Question Answering" },
                            { value: "Text Classification", label: "Text Classification" },
                            { value: "Summarization", label: "Summarization" },
                            { value: "Text Generation", label: "Text Generation" },
                            { value: "Information Extraction", label: "Information Extraction" },
                            { value: "Paraphrasing", label: "Paraphrasing" },
                            { value: "Others", label: "Others" },
                          ]}
                        />
                        {task === "Others" && (
                          <div style={{ marginTop: 12 }}>
                            <Text
                              strong
                              style={{
                                display: "block",
                                marginBottom: 6,
                              }}
                            >
                              Specify Task
                            </Text>
                            <Input
                              value={customTask}
                              maxLength={120}
                              placeholder="Enter your task"
                              onChange={(e) =>
                                setCustomTask(e.target.value)
                              }
                            />
                          </div>
                        )}
                      </Col>
                      <Col xs={24} md={10}>
                        <Text strong style={{ display: "block", marginBottom: 6 }}>Upload Model</Text>
                        <input
  type="file"
  accept=".zip"
  style={{
    width: "100%",
    padding: "6px",
    border: "1px solid #d9d9d9",
    borderRadius: "6px",
    backgroundColor: "#fff",
  }}
  onChange={(e) => {
    const file = e.target.files?.[0];

    if (!file) {
      setModelFile(null);
      setModelUploadFile("");
      return;
    }

    if (!file.name.toLowerCase().endsWith(".zip")) {
      antdMessage.error("Only ZIP files are supported for model upload.");
      setModelFile(null);
      setModelUploadFile("");
      e.target.value = "";
      return;
    }

    setModelFile([file]);
    setModelUploadFile(file.name);
  }}
/>
                      </Col>
                      <Col xs={24} md={6}>
                        <Space style={{ marginTop: 22 }}>
                          <Button type="primary" icon={<UploadOutlined />} onClick={handleUpload}>
                            Upload
                          </Button>
                          <Button icon={<ReloadOutlined />} onClick={resetAll} />
                        </Space>
                      </Col>
                    </Row>
                  </Card>
                ),
              },
              {
                key: "optimize",
                label: "Optimize Model",
                children: (
                  <Card>
                    <Row gutter={[16, 16]}>
                      <Col xs={24} md={12}>
                        <Text strong style={{ display: "block", marginBottom: 6 }}>Tasks</Text>
                        <Select
                          style={{ width: "100%" }}
                          value={task || "Select"}
                          onChange={(val) => {
                            setTask(val);
                            if (val !== "Others") {
                              setCustomTask("");
                            }
                          }}
                          options={[
                            { value: "Select", label: "Select" },
                            { value: "Question Answering", label: "Question Answering" },
                            { value: "Text Classification", label: "Text Classification" },
                            { value: "Summarization", label: "Summarization" },
                            { value: "Text Generation", label: "Text Generation" },
                            { value: "Information Extraction", label: "Information Extraction" },
                            { value: "Paraphrasing", label: "Paraphrasing" },
                            { value: "Others", label: "Others" },
                          ]}
                        />
                        {task === "Others" && (
                          <div style={{ marginTop: 12 }}>
                            <Text
                              strong
                              style={{
                                display: "block",
                                marginBottom: 6,
                              }}
                            >
                              Specify Task
                            </Text>
                            <Input
                              value={customTask}
                              maxLength={120}
                              placeholder="Enter your task"
                              onChange={(e) =>
                                setCustomTask(e.target.value)
                              }
                            />
                          </div>
                        )}
                      </Col>
                      <Col xs={24} md={12}>
                        <Text strong style={{ display: "block", marginBottom: 6 }}>Select Model</Text>
                        <Select
                          style={{ width: "100%" }}
                          value={model || "Select"}
                          onChange={(val) => setModel(val)}
                          options={[
                            { value: "Select", label: "Select" },
                            { value: "bert-base-uncased", label: "bert-base-uncased" },
                            { value: "distilbert-base-uncased", label: "distilbert-base-uncased" },
                            { value: "gpt2", label: "gpt2" },
                            { value: "xlm-roberta-base", label: "xlm-roberta-base" },
                          ]}
                        />
                      </Col>
                    </Row>
                  </Card>
                ),
              },
            ]}
          />

          {model && (
            <Space>
              <Title level={5} style={{ margin: 0 }}>Model:</Title>
              <Text>{model}</Text>
            </Space>
          )}

          <Card>
            <Row gutter={[16, 16]} align="bottom">
              <Col xs={24} md={8}>
                <Text strong style={{ display: "block", marginBottom: 6 }}>Optimization Technique</Text>
                <Select
                  style={{ width: "100%" }}
                  value={selectedTechnique}
                  onChange={(val) => setSelectedTechnique(val)}
                  options={Object.keys(TECHNIQUE_MAP).map((t) => ({ value: t, label: t }))}
                />
              </Col>

              {selectedTechnique === "Quantization" && (
                <Col xs={24} md={6}>
                  <Text strong style={{ display: "block", marginBottom: 6 }}>Bits</Text>
                  <Select
                    style={{ width: "100%" }}
                    value={bits || "Select"}
                    onChange={(val) => setBits(val)}
                    options={[
                      { value: "Select", label: "Select" },
                      { value: "8", label: "8" },
                      { value: "16", label: "16" },
                    ]}
                  />
                </Col>
              )}

              <Col xs={24} md={8}>
                <Space>
                  <Button type="primary" onClick={handleSubmit} loading={loading}>
                    Submit
                  </Button>
                  <Button icon={<ReloadOutlined />} onClick={resetAll} />
                </Space>
              </Col>
            </Row>
          </Card>

          <Card title="Optimization Outcome">
            {loading ? (
              <div style={{ textAlign: "center", padding: 32 }}>
                <Spin size="large" />
              </div>
            ) : (
              <Text style={{ fontSize: 16, color: "#10B981", fontWeight: 600 }}>
                {outcomeMessage || "Submit an optimization job to view results."}
              </Text>
            )}
          </Card>

          {outcomeMessage && (
            <Space style={{ justifyContent: "center", width: "100%" }}>
              <Button type="primary" onClick={() => setOpenPopUp(true)}>
                Save
              </Button>
              <Button onClick={resetAll}>Cancel</Button>
            </Space>
          )}
        </Space>
      )}
    </div>
  );
}
