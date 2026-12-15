import { useEffect, useState } from "react";
import { useNavigate } from "@/utils/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Input,
  Modal,
  Row,
  Select,
  Space,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CloudUploadOutlined,
  DownloadOutlined,
  SaveOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { FormFieldLabel } from "../components/molecules/FormFieldLabel";
import { useTabPermission } from "../utils/permissions";
import {
  downloadSizePrediction,
  getInstanceCost,
  getModelLists,
  saveSizePredictions,
} from "../api/apiService";

const { Text, Title } = Typography;

const INITIAL_FORM_DATA = {
  no_of_users: "upto 10",
  avg_no_of_queries_per_month: "upto 10",
  query_size: "Up to 3 sentences",
  response_size: "single sentence",
  query_pattern: "flat",
  user_profile: "internal",
  cloud_provider: "Azure",
  accepted_latency: "Best effort",
  cost_sensitivity: "cost optimized",
  batch_size: "Upto 10",
};

const FIELD_OPTIONS = {
  no_of_users: ["upto 10", "10-100", "101-1000", "1001-10000", "10000+"],
  avg_no_of_queries_per_month: ["upto 10", "10-20", "20-40", "40+"],
  query_size: [
    "Up to 3 sentences",
    "Up to 5 sentences",
    "Up to 10 sentences",
    "10+ sentences",
  ],
  response_size: ["single sentence", "with tables", "summary", "elaboration"],
  query_pattern: ["flat", "moderate spiky", "highly spiky"],
  user_profile: ["internal", "business", "customer"],
  cloud_provider: ["Azure", "Gcp", "Aws"],
  accepted_latency: ["Best effort", "Up to 10ms", "Up to 100ms", "Up to 1000ms"],
  cost_sensitivity: ["cost optimized", "performance optimized"],
  batch_size: ["Upto 10", "Upto 50", "Upto 128"],
};

export default function SizingRecommendationPage({ user_id }) {
  const navigate = useNavigate();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(7, user_id);

  const [modelData, setModelData] = useState({});
  const [optimizationTechniques, setOptimizationTechniques] = useState([]);
  const [selectedTechnique, setSelectedTechnique] = useState("");
  const [modelNames, setModelNames] = useState([]);
  const [selectedModelName, setSelectedModelName] = useState("");

  const [formData, setFormData] = useState(INITIAL_FORM_DATA);
  const [isLoading, setIsLoading] = useState(false);
  const [recommendation, setRecommendation] = useState(null);
  const [instanceCostResponse, setInstanceCostResponse] = useState(null);
  const [previousVersions, setPreviousVersions] = useState([]);
  const [saveStatus, setSaveStatus] = useState(null);
  const [isDeployDialogOpen, setIsDeployDialogOpen] = useState(false);

  useEffect(() => {
    getModelLists()
      .then((res) => {
        const data = res.data || {};
        setModelData(data);
        setOptimizationTechniques(Object.keys(data));
      })
      .catch((error) => {
        console.error("Error fetching model data:", error);
      });
  }, []);

  useEffect(() => {
    if (selectedTechnique && modelData[selectedTechnique]) {
      const names = [...new Set(modelData[selectedTechnique].map((item) => item[0]))];
      setModelNames(names);
      setSelectedModelName("");
    }
  }, [selectedTechnique, modelData]);

  const handleInputChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const fetchCostRecommendation = async () => {
    const userId = parseInt(localStorage.getItem("userid"), 10);
    const requestBody = {
      ...formData,
      model_name: selectedModelName,
      userid: userId,
      user_id: userId,
    };
    const response = await getInstanceCost(requestBody);
    setRecommendation(response.data);
    setInstanceCostResponse(response.data);
    const parsedPrev = Object.values(response.data?.previous_versions || {}).map(
      (version) => (typeof version === "string" ? JSON.parse(version) : version)
    );
    setPreviousVersions(parsedPrev);
  };

  const handleSubmit = async () => {
    if (!selectedTechnique) {
      return message.warning("Please select a Model Optimization Technique.");
    }
    if (!selectedModelName) {
      return message.warning("Please select a Model Name.");
    }
    setIsLoading(true);
    try {
      await fetchCostRecommendation();
    } catch (error) {
      console.error("Error calling API:", error);
      message.error("Error fetching recommendation");
    } finally {
      setIsLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!instanceCostResponse) return;
    const userId = parseInt(localStorage.getItem("userid"), 10);
    const payload = {
      ...formData,
      model_name: selectedModelName,
      userid: userId,
      user_id: userId,
      ...instanceCostResponse,
    };
    try {
      const response = await downloadSizePrediction(payload);
      const blob = new Blob([JSON.stringify(response.data, null, 2)], {
        type: "application/json",
      });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "size_prediction.json";
      link.click();
      window.URL.revokeObjectURL(url);
    } catch (error) {
      message.error(`Error downloading size prediction: ${error?.message || error}`);
    }
  };

  const handleSave = async () => {
    if (!instanceCostResponse) return;
    const userId = parseInt(localStorage.getItem("userid"), 10);
    const payload = {
      ...formData,
      model_name: selectedModelName,
      userid: userId,
      user_id: userId,
      ...instanceCostResponse,
    };
    try {
      await saveSizePredictions(payload);
      setSaveStatus("Saved successfully");
      message.success("Sizing prediction saved!");
      await fetchCostRecommendation();
    } catch (error) {
      setSaveStatus("Save failed");
      message.error(`Failed to save prediction: ${error?.message || error}`);
    }
  };

  const handleDeploy = () => {
    if (
      !selectedTechnique ||
      !selectedModelName ||
      !formData.cloud_provider ||
      !recommendation?.instance
    ) {
      message.error("Deployment recommendation details are incomplete.");
      return;
    }

    const deploymentHandoff = {
      optimizationTechnique: selectedTechnique,
      model: selectedModelName,
      cloud: formData.cloud_provider,
      vmSize: recommendation.instance,
      source: "sizing-recommendation",
    };

    sessionStorage.setItem("sizingDeploymentHandoff", JSON.stringify(deploymentHandoff));
    setIsDeployDialogOpen(false);
    navigate("/model-deployment?Deployment+Option");
  };

  const prevColumns = previousVersions.length
    ? Object.keys(previousVersions[0]).map((key) => ({
        title: key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase()),
        dataIndex: key,
        key,
        render: (val) => (val != null ? String(val) : "-"),
      }))
    : [];

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  return (
    <div>
      <PageHeroBanner
        title="Sizing Recommendation"
        subtitle="Estimate optimal cloud VM instance SKU and monthly compute cost before deployment"
      />

      {!hasPage("sizing recommendation") || tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card title="Model Selection">
            <Row gutter={[16, 16]}>
              <Col xs={24} md={12}>
                <FormFieldLabel label="Select model optimization technique" required />
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select Optimization Technique"
                  value={selectedTechnique || undefined}
                  options={optimizationTechniques.map((t) => ({ value: t, label: t }))}
                  onChange={setSelectedTechnique}
                />
              </Col>
              <Col xs={24} md={12}>
                <FormFieldLabel label="Select Model Name" required />
                <Select
                  style={{ width: "100%" }}
                  placeholder="Select Model Name"
                  disabled={!selectedTechnique}
                  value={selectedModelName || undefined}
                  options={modelNames.map((n) => ({ value: n, label: n }))}
                  onChange={setSelectedModelName}
                />
              </Col>
            </Row>
          </Card>

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={12}>
              <Card title="Functional Parameters" style={{ height: "100%" }}>
                <Row gutter={[12, 12]}>
                  {[
                    { key: "no_of_users", label: "Number of Users" },
                    {
                      key: "avg_no_of_queries_per_month",
                      label: "Avg Queries / Month",
                    },
                    { key: "query_size", label: "Query Size" },
                    { key: "response_size", label: "Response Size" },
                    { key: "query_pattern", label: "Query Pattern" },
                    { key: "user_profile", label: "User Profile" },
                  ].map((f) => (
                    <Col xs={24} sm={12} key={f.key}>
                      <FormFieldLabel label={f.label} required />
                      <Select
                        style={{ width: "100%" }}
                        value={formData[f.key]}
                        options={FIELD_OPTIONS[f.key].map((v) => ({ value: v, label: v }))}
                        onChange={(val) => handleInputChange(f.key, val)}
                      />
                    </Col>
                  ))}
                </Row>
              </Card>
            </Col>

            <Col xs={24} lg={12}>
              <Card title="Non-Functional Parameters" style={{ height: "100%" }}>
                <Row gutter={[12, 12]}>
                  {[
                    { key: "cloud_provider", label: "Cloud Provider" },
                    { key: "accepted_latency", label: "Accepted Latency" },
                    { key: "cost_sensitivity", label: "Cost Sensitivity" },
                    { key: "batch_size", label: "Batch Size" },
                  ].map((f) => (
                    <Col xs={24} sm={12} key={f.key}>
                      <FormFieldLabel label={f.label} required />
                      <Select
                        style={{ width: "100%" }}
                        value={formData[f.key]}
                        options={FIELD_OPTIONS[f.key].map((v) => ({ value: v, label: v }))}
                        onChange={(val) => handleInputChange(f.key, val)}
                      />
                    </Col>
                  ))}
                </Row>

                <Divider />

                <div style={{ display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    type="primary"
                    size="large"
                    icon={<ThunderboltOutlined />}
                    loading={isLoading}
                    onClick={handleSubmit}
                  >
                    Submit
                  </Button>
                </div>
              </Card>
            </Col>
          </Row>

          {recommendation && (
            <Card
              title="Recommendation"
              extra={
                <Space wrap>
                  {saveStatus && <Tag color="blue">{saveStatus}</Tag>}
                  <Button icon={<DownloadOutlined />} onClick={handleDownload}>
                    Download
                  </Button>
                  <Button icon={<SaveOutlined />} onClick={handleSave}>
                    Save
                  </Button>
                  <Button
                    type="primary"
                    icon={<CloudUploadOutlined />}
                    onClick={() => setIsDeployDialogOpen(true)}
                  >
                    Deploy
                  </Button>
                </Space>
              }
            >
              <Descriptions bordered column={{ xs: 1, md: 2 }}>
                <Descriptions.Item label="Recommended Instance">
                  <Title level={4} style={{ margin: 0, color: "var(--kpmg-cobalt)" }}>
                    {recommendation.instance || "-"}
                  </Title>
                </Descriptions.Item>
                <Descriptions.Item label="Estimated Monthly Cost">
                  <Title level={4} style={{ margin: 0 }}>
                    INR {recommendation.monthly_cost ?? "-"}/month
                  </Title>
                </Descriptions.Item>
              </Descriptions>
            </Card>
          )}

          {previousVersions.length > 0 && (
            <Card title="Previously saved estimation">
              <Table
                rowKey={(_, i) => i}
                columns={prevColumns}
                dataSource={previousVersions}
                scroll={{ x: "max-content" }}
              />
            </Card>
          )}
        </Space>
      )}

      <Modal
        open={isDeployDialogOpen}
        onCancel={() => setIsDeployDialogOpen(false)}
        title="Deploy Configuration"
        onOk={handleDeploy}
        okText="Deploy"
        width={680}
      >
        <Text type="secondary" style={{ display: "block", marginBottom: 16 }}>
          Review your configuration before deployment.
        </Text>
        <Row gutter={[12, 12]}>
          {Object.entries(formData).map(([key, value]) => (
            <Col xs={24} sm={12} key={key}>
              <Text strong style={{ fontSize: 12, display: "block", marginBottom: 4 }}>
                {key.replace(/_/g, " ").replace(/\b\w/g, (l) => l.toUpperCase())}
              </Text>
              <Input value={value} disabled />
            </Col>
          ))}
        </Row>
        {recommendation && (
          <Alert
            style={{ marginTop: 16 }}
            type="info"
            showIcon
            message="Recommendation"
            description={`Instance: ${recommendation.instance} | Monthly Cost: INR ${recommendation.monthly_cost}/month`}
          />
        )}
      </Modal>
    </div>
  );
}
