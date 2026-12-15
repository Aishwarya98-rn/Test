import React, { useEffect, useRef, useState } from "react";
import { Alert, Button, Card, Col, InputNumber, Modal, Row, Select, Space, Tag, Typography, Upload, message } from "antd";
import { DownloadOutlined, InboxOutlined } from "@ant-design/icons";
import { confirmQaDataset, downloadQaDataset, generateQaDataset, getQaDatasetStatus } from "@/api/apiService";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { StatusTag } from "@/components/atoms/StatusTag";

const { Dragger } = Upload;
const { Text } = Typography;

const MAX_FILE_SIZE = 20 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".docx"];

const MODEL_OPTIONS = [
  { id: "qwen2-1.5b-instruct", name: "Qwen2-1.5B-Instruct", available: true },
  { id: "llama-3.2-3b-instruct", name: "Llama 3.2 3B Instruct", available: false },
  { id: "mistral-7b-instruct-v0.3", name: "Mistral 7B Instruct v0.3", available: false },
];

const OUTPUT_OPTIONS = [
  { id: "pdf", name: "PDF", mimeType: "application/pdf" },
  {
    id: "docx",
    name: "DOCX",
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  },
  { id: "json", name: "JSON", mimeType: "application/json" },
  { id: "csv", name: "CSV", mimeType: "text/csv" },
];

const SHOW_GENERATION_TIME = true;

export function QaDatasetGeneratorPage() {
  const [file, setFile] = useState(null);
  const [qaCount, setQaCount] = useState(5);
  const [modelId, setModelId] = useState("qwen2-1.5b-instruct");
  const [outputFormat, setOutputFormat] = useState("pdf");
  const [job, setJob] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [confirmationJob, setConfirmationJob] = useState(null);
  const [confirming, setConfirming] = useState(false);
  const pollTimer = useRef(null);

  const clearPolling = () => {
    if (pollTimer.current) {
      clearInterval(pollTimer.current);
      pollTimer.current = null;
    }
  };

  useEffect(() => () => clearPolling(), []);

  const validateFile = (selectedFile) => {
    if (!selectedFile) return false;
    const name = selectedFile.name.toLowerCase();
    const validExtension = ALLOWED_EXTENSIONS.some((ext) => name.endsWith(ext));
    if (!validExtension) {
      message.error("Only PDF and DOCX files are supported.");
      return false;
    }
    if (selectedFile.size > MAX_FILE_SIZE) {
      message.error("The document must be 20 MB or smaller.");
      return false;
    }
    return true;
  };

  const selectFile = (selectedFile) => {
    if (validateFile(selectedFile)) {
      setFile(selectedFile);
      setJob(null);
      setConfirmationJob(null);
      clearPolling();
    }
  };

  const pollJob = (jobId) => {
    clearPolling();
    pollTimer.current = setInterval(async () => {
      try {
        const response = await getQaDatasetStatus(jobId);
        const nextJob = response.data;
        setJob(nextJob);

        if (nextJob.status === "confirmation_required") {
          clearPolling();
          setConfirmationJob(nextJob);
          setSubmitting(false);
          return;
        }
        if (["completed", "failed", "cancelled"].includes(nextJob.status)) {
          clearPolling();
          setSubmitting(false);
          if (nextJob.status === "completed") {
            message.success("Q&A dataset generation completed.");
          } else if (nextJob.status === "failed") {
            message.error(nextJob.error || "Q&A dataset generation failed.");
          }
        }
      } catch (error) {
        clearPolling();
        setSubmitting(false);
        message.error(error?.response?.data?.error || "Unable to retrieve generation status.");
      }
    }, 5000);
  };

  const handleGenerate = async () => {
    if (!file) {
      message.warning("Please select a PDF or DOCX document.");
      return;
    }
    const parsedQaCount = Number(qaCount);
    if (!Number.isInteger(parsedQaCount) || parsedQaCount < 1 || parsedQaCount > 50) {
      message.warning("Enter a whole number between 1 and 50.");
      return;
    }
    const selectedModel = MODEL_OPTIONS.find((m) => m.id === modelId);
    if (!selectedModel || !selectedModel.available) {
      message.warning("The selected model is not currently available.");
      return;
    }

    try {
      setSubmitting(true);
      setJob(null);
      const response = await generateQaDataset(file, parsedQaCount, modelId, outputFormat);
      const createdJob = response.data;
      setJob(createdJob);
      pollJob(createdJob.job_id);
      message.info("Generation started. This may take several minutes.");
    } catch (error) {
      setSubmitting(false);
      message.error(error?.response?.data?.error || "Unable to start Q&A dataset generation.");
    }
  };

  const handleAvailabilityConfirmation = async (continueGeneration) => {
    if (!confirmationJob || confirming) return;
    try {
      setConfirming(true);
      const response = await confirmQaDataset(confirmationJob.job_id, continueGeneration);
      const updatedJob = response.data;
      setJob(updatedJob);
      setConfirmationJob(null);

      if (continueGeneration) {
        setSubmitting(true);
        pollJob(updatedJob.job_id);
        message.info(
          `Generation will continue with ${updatedJob.qa_count_effective || updatedJob.qa_count_available} grounded Q&A pairs.`
        );
      } else {
        setSubmitting(false);
        message.info("Q&A dataset generation was cancelled.");
      }
    } catch (error) {
      message.error(error?.response?.data?.error || "Unable to process the confirmation.");
    } finally {
      setConfirming(false);
    }
  };

  const handleDownload = async () => {
    if (!job || job.status !== "completed") return;
    try {
      setDownloading(true);
      const response = await downloadQaDataset(job.job_id);
      const selectedOutput = OUTPUT_OPTIONS.find((o) => o.id === (job.output_format || outputFormat));
      const resolvedFormat = job.output_format || outputFormat || "pdf";
      const resolvedMimeType = job.output_mime_type || selectedOutput?.mimeType || "application/octet-stream";
      const blob = new Blob([response.data], { type: resolvedMimeType });
      const blobUrl = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      const baseName = (job.source_filename || "document").replace(/\.[^/.]+$/, "");
      link.href = blobUrl;
      link.download = `${baseName}_qa_dataset.${resolvedFormat}`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(blobUrl);
    } catch (error) {
      message.error(error?.response?.data?.error || "Unable to download the generated dataset.");
    } finally {
      setDownloading(false);
    }
  };

  const isRunning = job?.status === "queued" || job?.status === "running";

  return (
    <div>
      <PageHeroBanner title="Q&A Dataset Generator" backgroundImage="/backdrop-card.png" />

      <Modal
        open={Boolean(confirmationJob)}
        title="Available Q&A Pairs"
        onCancel={() => handleAvailabilityConfirmation(false)}
        footer={[
          <Button key="no" disabled={confirming} onClick={() => handleAvailabilityConfirmation(false)}>
            No
          </Button>,
          <Button key="yes" type="primary" loading={confirming} onClick={() => handleAvailabilityConfirmation(true)}>
            Yes, Continue
          </Button>,
        ]}
      >
        {confirmationJob && (
          <Space direction="vertical" size={10}>
            <Text>
              You requested <strong>{confirmationJob.qa_count_requested}</strong> Q&A pairs, but only{" "}
              <strong>{confirmationJob.qa_count_available || confirmationJob.qa_count_effective}</strong> grounded Q&A
              pairs are available from this document.
            </Text>
            <Text>
              Do you want to continue with{" "}
              <strong>{confirmationJob.qa_count_available || confirmationJob.qa_count_effective}</strong> pairs?
            </Text>
          </Space>
        )}
      </Modal>

      <Space direction="vertical" style={{ width: "100%" }} size={20}>
        <Card title="Document">
          <Dragger
            accept=".pdf,.docx"
            multiple={false}
            showUploadList={false}
            disabled={submitting}
            beforeUpload={(f) => {
              selectFile(f);
              return false;
            }}
          >
            <p className="ant-upload-drag-icon">
              <InboxOutlined style={{ color: "var(--kpmg-cobalt)" }} />
            </p>
            <p className="ant-upload-text">Drag and drop your document here, or Browse File</p>
            <p className="ant-upload-hint">Supported formats: PDF and DOCX • Maximum file size: 20 MB</p>
          </Dragger>

          {file && (
            <Card size="small" style={{ marginTop: 16 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <Text strong style={{ display: "block" }}>{file.name}</Text>
                  <Text type="secondary" style={{ fontSize: 12 }}>
                    {(file.size / 1024 / 1024).toFixed(2)} MB
                  </Text>
                </div>
                {!submitting && (
                  <Button
                    type="text"
                    danger
                    onClick={() => {
                      setFile(null);
                      setJob(null);
                      clearPolling();
                    }}
                  >
                    Remove
                  </Button>
                )}
              </div>
            </Card>
          )}

          <Row gutter={[16, 16]} style={{ marginTop: 24 }}>
            <Col xs={24} md={8}>
              <Text strong style={{ display: "block", marginBottom: 6 }}>Local Model</Text>
              <Select
                style={{ width: "100%" }}
                size="large"
                value={modelId}
                disabled={submitting}
                onChange={setModelId}
                options={MODEL_OPTIONS.map((m) => ({
                  value: m.id,
                  label: m.available ? m.name : `${m.name} - Coming soon`,
                  disabled: !m.available,
                }))}
              />
              <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                Locally hosted • CPU inference
              </Text>
            </Col>

            <Col xs={24} md={8}>
              <Text strong style={{ display: "block", marginBottom: 6 }}>Number of Q&A Pairs</Text>
              <InputNumber
                style={{ width: "100%" }}
                size="large"
                min={1}
                max={50}
                step={1}
                value={qaCount}
                disabled={submitting}
                onChange={(val) => setQaCount(val)}
              />
              <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 6 }}>
                Enter a whole number from 1 to 50. Larger datasets may take several minutes on the current CPU environment.
              </Text>
            </Col>

            <Col xs={24} md={8}>
              <Text strong style={{ display: "block", marginBottom: 6 }}>Output Format</Text>
              <Select
                style={{ width: "100%" }}
                size="large"
                value={outputFormat}
                disabled={submitting}
                onChange={setOutputFormat}
                options={OUTPUT_OPTIONS.map((o) => ({ value: o.id, label: o.name }))}
              />
            </Col>
          </Row>

          <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 24 }}>
            <Button
              type="primary"
              size="large"
              loading={isRunning || submitting}
              disabled={!file || submitting}
              onClick={handleGenerate}
            >
              {isRunning ? "Generating..." : "Generate Q&A Dataset"}
            </Button>
          </div>
        </Card>

        {job && (
          <Card title="Generation Status">
            <Row gutter={[16, 16]}>
              <Col xs={12} md={8}>
                <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Status</Text>
                <StatusTag status={job.status} />
              </Col>
              <Col xs={12} md={8}>
                <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Model</Text>
                <Text strong>{job.model}</Text>
              </Col>
              <Col xs={12} md={8}>
                <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Output Format</Text>
                <Tag>{(job.output_format || outputFormat).toUpperCase()}</Tag>
              </Col>
              <Col xs={12} md={8}>
                <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Requested</Text>
                <Text strong>{job.qa_count_effective || job.qa_count_requested} Q&A pairs</Text>
              </Col>
              <Col xs={12} md={8}>
                <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Generated</Text>
                <Text strong>{job.qa_count_generated} Q&A pairs</Text>
              </Col>
              {SHOW_GENERATION_TIME && job.status === "completed" && job.generation_seconds != null && (
                <Col xs={12} md={8}>
                  <Text type="secondary" style={{ fontSize: 12, display: "block" }}>Generation Time</Text>
                  <Text strong>Generated in {job.generation_seconds} seconds</Text>
                </Col>
              )}
            </Row>

            {job.message && <Alert type="info" message={job.message} style={{ marginTop: 16 }} />}

            {isRunning && (
              <Text type="secondary" style={{ display: "block", marginTop: 12 }}>
                Generation runs locally and can take several minutes. You can keep this page open while processing completes.
              </Text>
            )}

            {job.error && <Alert type="error" message={job.error} showIcon style={{ marginTop: 12 }} />}

            {job.status === "completed" && (
              <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 16 }}>
                <Button type="primary" icon={<DownloadOutlined />} loading={downloading} onClick={handleDownload}>
                  {downloading
                    ? "Downloading..."
                    : `Download Q&A ${(job.output_format || outputFormat).toUpperCase()}`}
                </Button>
              </div>
            )}
          </Card>
        )}
      </Space>
    </div>
  );
}
