import { useEffect, useState } from "react";
import { useNavigate } from "@/utils/navigation";
import { useRouter } from "next/router";
import {
  Avatar,
  Button,
  Card,
  Col,
  Descriptions,
  Divider,
  Drawer,
  Empty,
  Input,
  Pagination,
  Row,
  Select,
  Space,
  Tag,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  CommentOutlined,
  EyeOutlined,
  SearchOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { MetricStatCard } from "../components/molecules/MetricStatCard";
import { RatingDisplay } from "../components/molecules/RatingDisplay";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { useTabPermission } from "../utils/permissions";
import { dashboard, feedback, getModelDetails } from "../api/apiService";
import { getBusinessModelName } from "../utils/businessModelNames";

const { Text, Title } = Typography;

// Preserved static datasets from original llmopsv5/pages/model-market-place.js
export const MARKETPLACE_STATIC_DATA = [
  {
    id: 1,
    modelName: "EmployeeSatisfaction_RF_v1",
    createdBy: "Karthik",
    createdOn: "13-02-2024 21:03:18",
    ratings: 4,
  },
  {
    id: 2,
    modelName: "SocialMediaData_DT_v2",
    createdBy: "Vinay",
    createdOn: "21-02-2024 21:03:18",
    ratings: 3.5,
  },
  {
    id: 3,
    modelName: "LoanDisbursement_RF_v12",
    createdBy: "Vinay",
    createdOn: "01-02-2024 21:03:18",
    ratings: 3,
  },
  {
    id: 4,
    modelName: "AirlinePassenger_DT_v1",
    createdBy: "Karthik",
    createdOn: "17-02-2024 21:03:18",
    ratings: 4.5,
  },
  {
    id: 5,
    modelName: "HeathReport_RF_v3.2",
    createdBy: "Sai",
    createdOn: "23-02-2024 21:03:18",
    ratings: 4.3,
  },
  {
    id: 6,
    modelName: "test_model1",
    createdBy: "Raghav",
    createdOn: "24-08-2024 21:03:18",
    ratings: 5,
  },
];

export const MARKETPLACE_STATIC_SUB_DATA = [
  { label: "Precision", data: "70%" },
  { label: "Recall", data: "60%" },
  { label: "F1 score", data: "75%" },
  { label: "#Alert for model Performance drift", data: 3 },
  { label: "#Alert for model data drift", data: 3 },
  { label: "Columns in the data set", data: 19 },
  { label: "Threshold for alert for model monitoring", data: "20%" },
  { label: "Threshold for alert data drift", data: 0.6 },
  { label: "Threshold for alert for model fairness", data: 0.8 },
];

function inferModelType(name) {
  const normalized = String(name || "").toLowerCase();
  if (normalized.includes("quantized")) return "Quantized";
  if (normalized.includes("pruned")) return "Pruned";
  if (normalized.includes("finetuned") || normalized.includes("fine_tuned")) {
    return "Fine-tuned";
  }
  return "Base model";
}

function getInitials(name) {
  const parts = String(name || "M")
    .split(/[^a-zA-Z0-9]+/)
    .filter(Boolean);
  if (parts.length === 0) return "M";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function parseMetricEntries(rawMetrics) {
  if (!rawMetrics) return [];
  if (typeof rawMetrics === "object" && !Array.isArray(rawMetrics)) {
    return Object.entries(rawMetrics);
  }
  if (Array.isArray(rawMetrics)) {
    return rawMetrics
      .map((metric, idx) => {
        if (Array.isArray(metric) && metric.length >= 2) return [metric[0], metric[1]];
        if (metric && typeof metric === "object") {
          return [metric.name || metric.label || `Metric ${idx + 1}`, metric.value ?? metric.score ?? "-"];
        }
        return null;
      })
      .filter(Boolean);
  }
  return [];
}

export default function ModelMarketplaceCatalogPage({ user_id }) {
  const navigate = useNavigate();
  const router = useRouter();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(6, user_id);

  const [rowData, setRowData] = useState({});
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");

  const [activeCategory, setActiveCategory] = useState(null);

  const [marketplaceModelFilters, setMarketplaceModelFilters] =
    useState({
      trained: [],
      deployed: [],
      active_deployed: [],
      performance_drift: [],
    });

  const [categoryFiltersLoaded, setCategoryFiltersLoaded] =
    useState(false);

  const handleCategoryClick = (category) => {
    if (!categoryFiltersLoaded) return;

    setActiveCategory((previous) =>
      previous === category ? null : category
    );

    setCurrentPage(1);
  };
  const [currentPage, setCurrentPage] = useState(1);
  const [modelsPerPage, setModelsPerPage] = useState(12);
  const [selectedModel, setSelectedModel] = useState(null);
  const [selectedMeans, setSelectedMeans] = useState([]);
  const [marketplaceSummary, setMarketplaceSummary] = useState({
    models_trained: 0,
    models_deployed: 0,
    active_deployed_models: 0,
    models_with_performance_drift: 0,
  });

  useEffect(() => {
    const userId = localStorage.getItem("userid")
      ? parseInt(localStorage.getItem("userid"), 10)
      : null;
    if (userId) {
      dashboard(userId)
        .then((res) => {
          if (res.data?.marketplace_summary) {
            const summary = res.data.marketplace_summary;

          setMarketplaceSummary(summary);

          const filters = summary.marketplace_model_filters;

          if (
            filters &&
            [
              "trained",
              "deployed",
              "active_deployed",
              "performance_drift",
            ].every((key) => Array.isArray(filters[key]))
          ) {
            setMarketplaceModelFilters(filters);
            setCategoryFiltersLoaded(true);
          } else {
            setCategoryFiltersLoaded(false);
          }
          }
        })
        .catch((err) => {
          console.error("Error fetching marketplace summary:", err);
        });
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    feedback()
      .then((res) => {
        setRowData(res.data || {});
      })
      .catch((error) => {
        setRowData({});
        message.error(
          String(error?.message || "").includes("403")
            ? "No enough permissions for user!"
            : error?.message || "Failed to load models"
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const openDetails = async (modelName) => {
    setSelectedModel(modelName);
    setSelectedMeans([]);
    try {
      const response = await getModelDetails(modelName);
      setSelectedMeans(response.data?.model_details?.means || []);
    } catch {
      setSelectedMeans([]);
    }
  };

  useEffect(() => {
    if (!router.isReady || loading) return;

    const model =
      typeof router.query.model === "string"
        ? router.query.model
        : "";

    if (!model) return;

    if (Object.prototype.hasOwnProperty.call(rowData, model)) {
      setSearchTerm(model);
      setCurrentPage(1);
      setSelectedModel(model);
    }
  }, [router.isReady, router.query.model, loading, rowData]);

  const allModels = Object.keys(rowData);
  const selectedCategoryModels =
    activeCategory && categoryFiltersLoaded
      ? new Set(marketplaceModelFilters[activeCategory] || [])
      : null;

  const filteredModels = allModels.filter((modelName) => {


    if (
      selectedCategoryModels &&
      !selectedCategoryModels.has(modelName)
    ) {
      return false;
    }

    const q = searchTerm.toLowerCase().trim();
    if (!q) return true;
    const model = rowData[modelName] || {};
    return (
      modelName.toLowerCase().includes(q) ||
      getBusinessModelName(modelName).toLowerCase().includes(q) ||
      String(model.model_created_by || "").toLowerCase().includes(q) ||
      String(model.deployment_status || "").toLowerCase().includes(q) ||
      String(model.source_model || "").toLowerCase().includes(q)
    );
  });

  const indexOfLast = currentPage * modelsPerPage;
  const indexOfFirst = indexOfLast - modelsPerPage;
  const currentModels = filteredModels.slice(indexOfFirst, indexOfLast);

  const selectedObj = selectedModel ? rowData[selectedModel] || {} : null;
  const selectedStatus = selectedObj
    ? selectedObj.deployment_status ||
      selectedObj.status ||
      (selectedObj.model_deployed_on ? "Deployed" : "Available")
    : "";
  const selectedRating = selectedObj?.average != null
    ? Math.max(0, Math.min(5, Number(selectedObj.average) || 0))
    : 0;
  const selectedMetrics = selectedObj ? parseMetricEntries(selectedObj.metrics) : [];

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  return (
    <div>
      <PageHeroBanner
        title="Model Marketplace"
        subtitle="Browse registered foundation, fine-tuned, and optimized models with lifecycle details and ratings"
      />

      {!hasPage("table") && hasPage("feedback") ? (
        <NoPermissionsState />
      ) : tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} xl={6}>
              <Tooltip
 title="Models recorded from training or optimization."
 styles={{ root: { maxWidth: 380 } } }

 placement="top"
 mouseEnterDelay={0.15}
 autoAdjustOverflow
 styles={{
   root: { maxWidth: 420 },
   body: {
     padding: "10px 14px",
     fontSize: 13,
     lineHeight: 1.5,
   },
 }}
>
  <div style={{ height: "100%", cursor: "pointer" }}>
<MetricStatCard
                label="Models Trained"
                value={marketplaceSummary.models_trained}
                highlighted
            onClick={categoryFiltersLoaded ? () => handleCategoryClick("trained") : undefined}
            selected={activeCategory === "trained"}
              />
  </div>
</Tooltip>
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <Tooltip
 title="Models successfully deployed, including those no longer active."
 styles={{ root: { maxWidth: 380 } } }

 placement="top"
 mouseEnterDelay={0.15}
 autoAdjustOverflow
 styles={{
   root: { maxWidth: 420 },
   body: {
     padding: "10px 14px",
     fontSize: 13,
     lineHeight: 1.5,
   },
 }}
>
  <div style={{ height: "100%", cursor: "pointer" }}>
<MetricStatCard
                label="Models Deployed"
                value={marketplaceSummary.models_deployed}
                highlighted
            onClick={categoryFiltersLoaded ? () => handleCategoryClick("deployed") : undefined}
            selected={activeCategory === "deployed"}
              />
  </div>
</Tooltip>
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <Tooltip
 title="Models whose latest deployment is recorded as running."
 styles={{ root: { maxWidth: 380 } } }

 placement="top"
 mouseEnterDelay={0.15}
 autoAdjustOverflow
 styles={{
   root: { maxWidth: 420 },
   body: {
     padding: "10px 14px",
     fontSize: 13,
     lineHeight: 1.5,
   },
 }}
>
  <div style={{ height: "100%", cursor: "pointer" }}>
<MetricStatCard
                label="Active Deployed Model"
                value={marketplaceSummary.active_deployed_models}
                highlighted
            onClick={categoryFiltersLoaded ? () => handleCategoryClick("active_deployed") : undefined}
            selected={activeCategory === "active_deployed"}
              />
  </div>
</Tooltip>
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <Tooltip
 title="Models with recorded drift exceeding 0.5."
 styles={{ root: { maxWidth: 380 } } }

 placement="top"
 mouseEnterDelay={0.15}
 autoAdjustOverflow
 styles={{
   root: { maxWidth: 420 },
   body: {
     padding: "10px 14px",
     fontSize: 13,
     lineHeight: 1.5,
   },
 }}
>
  <div style={{ height: "100%", cursor: "pointer" }}>
<MetricStatCard
                label="Models With Performance Drift"
                value={marketplaceSummary.models_with_performance_drift}
                highlighted
            onClick={categoryFiltersLoaded ? () => handleCategoryClick("performance_drift") : undefined}
            selected={activeCategory === "performance_drift"}
              />
  </div>
</Tooltip>
            </Col>
          </Row>

          <Card
            title={`Model Repository (${filteredModels.length})`}
            extra={
              <Space wrap>
                
                <Input
                  prefix={<SearchOutlined />}
                  placeholder="Search models..."
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setCurrentPage(1);
                  }}
                  allowClear
                  style={{ width: 260 }}
                />
                <Select
                  value={modelsPerPage}
                  onChange={(val) => {
                    setModelsPerPage(val);
                    setCurrentPage(1);
                  }}
                  options={[
                    { value: 12, label: "12 / page" },
                    { value: 24, label: "24 / page" },
                  ]}
                  style={{ width: 115 }}
                />
              </Space>
            }
          >
            {loading ? (
              <LoadingSpinner tip="Loading models..." />
            ) : currentModels.length === 0 ? (
              <Empty description="No models match your search." />
            ) : (
              <>
                <Row gutter={[16, 16]}>
                  {currentModels.map((modelName) => {
                    const item = rowData[modelName] || {};
                    const modelType = inferModelType(modelName);
                    const statusLabel =
                      item.deployment_status ||
                      item.status ||
                      (item.model_deployed_on ? "Deployed" : "Available");
                    const ratingVal =
                      item.average != null
                        ? Math.max(0, Math.min(5, Number(item.average) || 0))
                        : 0;
                    return (
                      <Col xs={24} sm={12} lg={8} xl={6} key={modelName}>
                        <Card
                          hoverable
                          style={{ height: "100%", display: "flex", flexDirection: "column" }}
                          bodyStyle={{
                            flex: 1,
                            display: "flex",
                            flexDirection: "column",
                            justifyContent: "space-between",
                            gap: 12,
                          }}
                        >
                          <div>
                            <div
                              style={{
                                display: "flex",
                                alignItems: "flex-start",
                                justifyContent: "space-between",
                                gap: 10,
                                marginBottom: 10,
                              }}
                            >
                              <Avatar
                                style={{
                                  backgroundColor: "#00338D",
                                  fontWeight: 700,
                                  flexShrink: 0,
                                }}
                              >
                                {getInitials(getBusinessModelName(modelName))}
                              </Avatar>
                              <Space size={4} wrap>
                                <Tag color="blue">{modelType}</Tag>
                                <Tag
                                  color={
                                    statusLabel.toUpperCase() === "RUNNING"
                                      ? "success"
                                      : statusLabel.toUpperCase() === "FAILED"
                                        ? "error"
                                        : "default"
                                  }
                                >
                                  {statusLabel}
                                </Tag>
                              </Space>
                            </div>

                            <Title
                              level={5}
                              ellipsis={{ tooltip: getBusinessModelName(modelName) }}
                              style={{ margin: "0 0 6px 0" }}
                            >
                              {getBusinessModelName(modelName)}
                            </Title>

                            <Text
                              type="secondary"
                              ellipsis={{ rows: 2 }}
                              style={{ fontSize: 12, display: "block", minHeight: 36 }}
                            >
                              {item.description ||
                                item.dataset_description ||
                                `Source model: ${item.source_model || "-"}`}
                            </Text>

                            <div style={{ marginTop: 10 }}>
                              <RatingDisplay value={ratingVal} showNumeric />
                            </div>

                            <Divider style={{ margin: "10px 0" }} />

                            <Space direction="vertical" size={2} style={{ width: "100%", fontSize: 12 }}>
                              <Text type="secondary">
                                <strong>Created by:</strong> {item.model_created_by || "-"}
                              </Text>
                              <Text type="secondary">
                                <strong>Function:</strong> {item.function || item.function_name || "-"}
                              </Text>
                              <Text type="secondary">
                                <strong>Created on:</strong> {item.model_created_on || "-"}
                              </Text>
                            </Space>
                          </div>

                          <Space style={{ width: "100%", justifyContent: "space-between" }}>
                            <Button
                              size="small"
                              icon={<EyeOutlined />}
                              onClick={() => openDetails(modelName)}
                            >
                              View details
                            </Button>
                            <Button
                              size="small"
                              type="primary"
                              icon={<CommentOutlined />}
                              onClick={() =>
                                navigate(`/feedback?name=${encodeURIComponent(modelName)}`)
                              }
                            >
                              View reviews
                            </Button>
                          </Space>
                        </Card>
                      </Col>
                    );
                  })}
                </Row>

                <div style={{ display: "flex", justifyContent: "flex-end", marginTop: 20 }}>
                  <Pagination
                    current={currentPage}
                    pageSize={modelsPerPage}
                    total={filteredModels.length}
                    onChange={(page) => {
                      setCurrentPage(page);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    showSizeChanger={false}
                  />
                </div>
              </>
            )}
          </Card>
        </Space>
      )}

      <Drawer
        open={Boolean(selectedModel)}
        onClose={() => setSelectedModel(null)}
        title={selectedModel || "Model Details"}
        width={640}
        extra={
          <Space>
            <Button onClick={() => setSelectedModel(null)}>Close</Button>
            {selectedModel && (
              <Button
                type="primary"
                icon={<CommentOutlined />}
                onClick={() =>
                  navigate(`/feedback?name=${encodeURIComponent(selectedModel)}`)
                }
              >
                View reviews
              </Button>
            )}
          </Space>
        }
      >
        {selectedObj && (
          <Space direction="vertical" size="large" style={{ width: "100%" }}>
            <div>
              <Space style={{ marginBottom: 8 }}>
                <Tag color="blue">{inferModelType(selectedModel)}</Tag>
                <Tag
                  color={
                    selectedStatus.toLowerCase() === "deployed" ? "success" : "default"
                  }
                >
                  {selectedStatus}
                </Tag>
              </Space>
              <div>
                <RatingDisplay value={selectedRating} showNumeric size="large" />
              </div>
            </div>

            <Descriptions title="Overview" bordered column={1} size="small">
              <Descriptions.Item label="Model Name">{selectedModel}</Descriptions.Item>
              <Descriptions.Item label="Source Model">
                {selectedObj.source_model || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Created By">
                {selectedObj.model_created_by || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Function">
                {selectedObj.function || selectedObj.function_name || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Description">
                {selectedObj.description || "-"}
              </Descriptions.Item>
            </Descriptions>

            <Descriptions title="Lifecycle" bordered column={1} size="small">
              <Descriptions.Item label="Trained on">
                {selectedObj.model_created_on || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Deployed on">
                {selectedObj.model_deployed_on || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Latest deployment">
                {selectedObj.latest_deployment || selectedObj.model_deployed_on || "-"}
              </Descriptions.Item>
            </Descriptions>

            <Descriptions title="Dataset" bordered column={1} size="small">
              <Descriptions.Item label="Dataset name">
                {selectedObj.dataset_name || "-"}
              </Descriptions.Item>
              <Descriptions.Item label="Dataset description">
                {selectedObj.dataset_description || "-"}
              </Descriptions.Item>
            </Descriptions>

            {(selectedMetrics.length > 0 || Object.keys(selectedMeans || {}).length > 0) && (
              <Card size="small" title="Performance Metrics">
                <Row gutter={[12, 12]}>
                  {selectedMetrics.map(([k, v]) => {
                    const num = Number(v);
                    const formatted =
                      v !== null && v !== "" && typeof v !== "boolean" && Number.isFinite(num)
                        ? Number.isInteger(num)
                          ? num.toLocaleString()
                          : Number(num.toFixed(4)).toString()
                        : String(v ?? "-");
                    return (
                      <Col xs={24} sm={12} key={k}>
                        <MetricStatCard
                          label={k}
                          value={formatted}
                          helper={formatted !== String(v ?? "-") ? `Raw: ${v}` : undefined}
                        />
                      </Col>
                    );
                  })}
                  {!Array.isArray(selectedMeans) &&
                    Object.entries(selectedMeans || {}).map(([k, v]) => {
                      const num = Number(v);
                      const formatted =
                        v !== null && v !== "" && typeof v !== "boolean" && Number.isFinite(num)
                          ? Number.isInteger(num)
                            ? num.toLocaleString()
                            : Number(num.toFixed(4)).toString()
                          : String(v ?? "-");
                      return (
                        <Col xs={24} sm={12} key={`mean_${k}`}>
                          <MetricStatCard
                            label={k.replace(/_/g, " ")}
                            value={formatted}
                            helper={formatted !== String(v ?? "-") ? `Raw: ${v}` : undefined}
                          />
                        </Col>
                      );
                    })}
                </Row>
              </Card>
            )}
          </Space>
        )}
      </Drawer>
    </div>
  );
}
