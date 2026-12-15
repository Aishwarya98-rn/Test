import React, { useState } from "react";
import { Button, Card, Col, Input, Row, Select, Space, Typography, message } from "antd";
import { ReloadOutlined, SettingOutlined, UploadOutlined } from "@ant-design/icons";
import { fineTuning, uploadFinetuneDocument } from "@/api/apiService";
import { useTabPermission } from "@/utils/permissions";
import { getModelOptimizationTabs } from "@/utils/optimizationTabs";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { FormFieldLabel } from "@/components/molecules/FormFieldLabel";
import { FineTuneParamsModal } from "@/components/organisms/FineTuneParamsModal";

const { TextArea } = Input;
const { Text } = Typography;

// KORTEX_FINETUNE_FORMATS_V1
const DATASET_EXTENSIONS = [
  ".csv", ".json", ".jsonl",
  ".xlsx", ".xls", ".pdf",
  ".docx", ".txt"
];

const getDatasetExtension = (file) =>
  file?.name?.slice(file.name.lastIndexOf(".")).toLowerCase() || "";

const isSupportedDataset = (file) =>
  !!file &&
  DATASET_EXTENSIONS.includes(getDatasetExtension(file));


export function FineTuneLlmPage({ user_id }) {
  const { hasPage, isLoading: permLoading } = useTabPermission(2, user_id);
  const [model, setModel] = useState("");
  const [dataset, setDataset] = useState(null);
  const [learningrate, setLearningrate] = useState("");
  const [batchsize, setBatchsize] = useState("");
  const [epoch, setEpoch] = useState("");
  const [optimizer, setOptimizer] = useState("");
  const [openPopUp, setOpenPopUp] = useState(false);
  const [inputColumn, setInputColumn] = useState("");
  const [outputColumn, setOutputColumn] = useState("");
  const [query, setQuery] = useState("");
  const [testOutcome, setTestOutcome] = useState("");
  const [finetunedOutcome, setFinetunedOutcome] = useState("");
  const [loading, setLoading] = useState({ loader1: false, loader2: false });

  // Preserved verbatim defaults from llmopsv5/pages/fine-tune-LLM.js
  const [additionalParameters, setAdditionalParameters] = useState({
    lora_r: 64,
    lora_alpha: 16,
    lora_dropout: 0.1,
    max_grad_norm: 0.3,
    gradient_checkpointing: true,
    weight_decay: 0.001,
    device_map: null,
    llm_apitoken: "",
    target_modules: null,
    quant_toggle: true,
    use_4bit: true,
    bnb_4bit_compute_dtype: "float16",
    bnb_4bit_quant_type: "nf4",
    use_nested_quant: false,
  });

  if (permLoading) return <LoadingSpinner />;

  const uploadFile = () => {
    // Validate file selection before contacting the backend.
    if (!dataset) {
      message.error("Please select a dataset file before uploading.");
      return;
    }

    if (!isSupportedDataset(dataset)) {
      message.error("Unsupported dataset format.");
      return;
    }

    if (dataset.size === 0) {
      message.error("The selected dataset file is empty.");
      return;
    }

    const formData = new FormData();
    formData.append("file", dataset);
    formData.append("user_id", parseInt(localStorage.getItem("userid"), 10));
    setLoading((prev) => ({ ...prev, loader1: true }));

    uploadFinetuneDocument(formData)
      .then(() => message.success("File Uploaded Successfully"))
      .catch(() => message.error("Error in uploading file"))
      .finally(() => setLoading((prev) => ({ ...prev, loader1: false })));
  };

  const handleSubmit = () => {
    if (getDatasetExtension(dataset) !== ".csv") {
      message.warning(
        "Fine-tuning currently requires a CSV dataset. Other formats need preprocessing."
      );
      return;
    }

    if (!inputColumn.trim() || !outputColumn.trim()) {
      message.warning("Enter Input and Output column names.");
      return;
    }

    const payload = {
      query,
      input_column: inputColumn,
      output_column: outputColumn,
      learning_rate: parseFloat(learningrate),
      epoch: parseFloat(epoch),
      optim: optimizer,
      batch_size: parseFloat(batchsize),
      lora_r: parseFloat(additionalParameters.lora_r),
      lora_alpha: parseFloat(additionalParameters.lora_alpha),
      lora_dropout: parseFloat(additionalParameters.lora_dropout),
      max_grad_norm: parseFloat(additionalParameters.max_grad_norm),
      gradient_checkpointing: additionalParameters.gradient_checkpointing ? "True" : "False",
      weight_decay: parseFloat(additionalParameters.weight_decay),
      llmmodel: model,
      device_map: additionalParameters.device_map,
      llm_apitoken: additionalParameters.llm_apitoken,
      userid: localStorage.getItem("userid") ? parseInt(localStorage.getItem("userid"), 10) : null,
      quant_toggle: additionalParameters.quant_toggle ? "True" : "False",
      use_4bit: additionalParameters.use_4bit ? "True" : "False",
      bnb_4bit_compute_dtype: additionalParameters.bnb_4bit_compute_dtype,
      bnb_4bit_quant_type: additionalParameters.bnb_4bit_quant_type,
      use_nested_quant: additionalParameters.use_nested_quant ? "True" : "False",
      target_modules: additionalParameters.target_modules,
      user_id: parseInt(localStorage.getItem("userid"), 10),
    };

    setLoading((prev) => ({ ...prev, loader2: true }));
    fineTuning(payload)
      .then((res) => {
        setTestOutcome(res.data.before || "");
        setFinetunedOutcome(res.data.after || "");
        message.success("Successfully FineTuned");
      })
      .catch(() => message.error("Something went wrong"))
      .finally(() => setLoading((prev) => ({ ...prev, loader2: false })));
  };

  const handleReset = () => {
    setModel("");
    setDataset(null);
    setInputColumn("");
    setOutputColumn("");
    setQuery("");
    setLearningrate("");
    setBatchsize("");
    setEpoch("");
    setOptimizer("");
    setTestOutcome("");
    setFinetunedOutcome("");
  };

  return (
    <div>
      <PageHeroBanner
        title="Model Optimization"
        backgroundImage="/modeloptimization.png"
        tabs={getModelOptimizationTabs(hasPage)}
        activeKey="finetune"
      />

      {!hasPage("LLM Fine-tune") ? (
        <NoPermissionsState />
      ) : (
        <>
          <FineTuneParamsModal
            open={openPopUp}
            onClose={() => setOpenPopUp(false)}
            additionalParameters={additionalParameters}
            setAdditionalParameters={setAdditionalParameters}
          />

          <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 12 }}>
            <Button icon={<ReloadOutlined />} onClick={handleReset}>
              Reset
            </Button>
          </div>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={13}>
              <Card title="LLM Fine-tune Configuration">
                <Space direction="vertical" style={{ width: "100%" }} size={14}>
                  <div>
                    <FormFieldLabel label="LLM Fine-tune" />
                    <Select
                      style={{ width: "100%" }}
                      value={model}
                      onChange={setModel}
                      options={[
                        { value: "", label: "---Select Model---" },
                        { value: "h2oai/h2o-danube3-500m-chat", label: "h2oai/h2o-danube3-500m-chat" },
                        { value: "openai-community/gpt2", label: "openai-community/gpt2" },
                        { value: "google/gemma-2-2b-it", label: "google/gemma-2-2b-it" },
                      ]}
                    />
                  </div>

                  <div>
                    <FormFieldLabel label="Upload Dataset" />
                    <Space style={{ width: "100%" }}>
                      <Input
                        type="file"
                        accept=".csv,.json,.jsonl,.xlsx,.xls,.pdf,.docx,.txt"
                        onChange={(e) => {
                          const file = e.target.files?.[0] || null;

                          if (file && (!isSupportedDataset(file) || !file.size)) {
                            message.error("Unsupported or empty dataset file.");
                            e.target.value = "";
                            setDataset(null);
                            return;
                          }

                          setDataset(file);
                          setInputColumn("");
                          setOutputColumn("");
                        }}
                      />
                      <Button type="primary" icon={<UploadOutlined />} loading={loading.loader1} onClick={uploadFile}>
                        Upload
                      </Button>
                    </Space>
                  </div>

                  {dataset && getDatasetExtension(dataset) !== ".csv" && (
                    <Text type="secondary" style={{ fontSize: 12 }}>
                      File selected for dataset preparation. Direct fine-tuning
                      currently uses CSV input/output pairs.
                    </Text>
                  )}

                  {(!dataset || getDatasetExtension(dataset) === ".csv") && (
                  <Row gutter={12}>
                    <Col xs={24} sm={12}>
                      <FormFieldLabel label="Input Column" />
                      <Input value={inputColumn} onChange={(e) => setInputColumn(e.target.value)} />
                    </Col>
                    <Col xs={24} sm={12}>
                      <FormFieldLabel label="Output Column" />
                      <Input value={outputColumn} onChange={(e) => setOutputColumn(e.target.value)} />
                    </Col>
                  </Row>
                  )}

                  <div>
                    <FormFieldLabel label="Query" />
                    <Space style={{ width: "100%" }}>
                      <Input value={query} onChange={(e) => setQuery(e.target.value)} style={{ flex: 1 }} />
                      <Button icon={<SettingOutlined />} onClick={() => setOpenPopUp(true)}>
                        Advanced Config
                      </Button>
                    </Space>
                  </div>

                  <Row gutter={12}>
                    <Col xs={24} sm={8}>
                      <FormFieldLabel
                        label="Learning Rate"
                        helper="Typically between 1e-6 to 1e-2."
                        tooltip="The step size used in optimization to control the speed of convergence."
                      />
                      <Input value={learningrate} onChange={(e) => setLearningrate(e.target.value)} />
                    </Col>
                    <Col xs={24} sm={8}>
                      <FormFieldLabel
                        label="Batch Size"
                        helper="1 to 10000+"
                        tooltip="The number of samples processed before the model is updated."
                      />
                      <Input value={batchsize} onChange={(e) => setBatchsize(e.target.value)} />
                    </Col>
                    <Col xs={24} sm={8}>
                      <FormFieldLabel
                        label="Epoch"
                        helper="1 to 100000"
                        tooltip="The number of full training passes over the entire dataset."
                      />
                      <Input value={epoch} onChange={(e) => setEpoch(e.target.value)} />
                    </Col>
                  </Row>

                  <div>
                    <FormFieldLabel label="Optimizer" />
                    <Space style={{ width: "100%" }}>
                      <Select
                        style={{ width: 240 }}
                        value={optimizer || "Select"}
                        onChange={setOptimizer}
                        options={[
                          { value: "Select", label: "Select" },
                          { value: "Adam", label: "Adam" },
                          { value: "Stochastic Gradient Descent", label: "Stochastic Gradient Descent" },
                          { value: "adamw_torch", label: "adamw_torch" },
                        ]}
                      />
                      <Button type="primary" loading={loading.loader2} onClick={handleSubmit}>
                        Fine-tune Model
                      </Button>
                    </Space>
                  </div>
                </Space>
              </Card>
            </Col>

            <Col xs={24} lg={11}>
              <Space direction="vertical" style={{ width: "100%" }} size={16}>
                <Card title="Test Outcome">
                  <TextArea rows={7} readOnly value={testOutcome} />
                </Card>
                <Card title="Fine-tune Outcome">
                  <TextArea rows={7} readOnly value={finetunedOutcome} />
                </Card>
              </Space>
            </Col>
          </Row>
        </>
      )}
    </div>
  );
}
