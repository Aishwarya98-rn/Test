import { useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "@/utils/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Input,
  List,
  Modal,
  Progress,
  Rate,
  Row,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  EditOutlined,
  ReloadOutlined,
  RobotOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { RatingDisplay } from "../components/molecules/RatingDisplay";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import {
  feedBackCounts,
  getMarketplaceReviewInsights,
  getModelDetails,
  inputModelDetails,
} from "../api/apiService";

const { Paragraph, Text, Title } = Typography;
const { TextArea } = Input;

const RATING_FIELDS = [
  {
    key: "accuracy",
    label: "Accuracy",
    description: "How consistently were the model results correct?",
  },
  {
    key: "response",
    label: "Response quality",
    description: "How useful and complete were the model responses?",
  },
  {
    key: "ease_of_use",
    label: "Ease of use",
    description: "How easy was the model to understand and work with?",
  },
  {
    key: "hallucination",
    label: "Groundedness",
    description: "How reliably did responses avoid unsupported claims?",
  },
  {
    key: "cost_of_prediction",
    label: "Cost efficiency",
    description: "Was the model performance worth its compute cost?",
  },
];

const EMPTY_FORM = {
  accuracy: 0,
  response: 0,
  ease_of_use: 0,
  hallucination: 0,
  cost_of_prediction: 0,
};

const safeNumber = (v) => (Number.isFinite(Number(v)) ? Number(v) : 0);
const clampRating = (v) => Math.max(0, Math.min(5, safeNumber(v)));

const formatDimensionText = (dim) => {
  if (dim == null) return "";
  if (typeof dim === "string" || typeof dim === "number") return String(dim);
  if (typeof dim === "object") {
    const label = dim.label || dim.key || "";
    const hasScore = dim.score !== undefined && dim.score !== null && Number.isFinite(Number(dim.score));
    if (label && hasScore) return `${label} (${Number(dim.score).toFixed(2)})`;
    if (label) return String(label);
    return JSON.stringify(dim);
  }
  return String(dim);
};

const formatInsightList = (value) => {
  if (Array.isArray(value)) {
    return value.map((item) => formatDimensionText(item)).filter(Boolean).join(" • ");
  }
  return formatDimensionText(value);
};

const recordRating = (record) => {
  if (!record) return 0;
  const total = RATING_FIELDS.reduce(
    (sum, field) => sum + clampRating(record[field.key]),
    0
  );
  return total / RATING_FIELDS.length;
};

const formatReviewDate = (value) => {
  if (!value) return "Date unavailable";
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return String(value);
  return parsed.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatTimestampForSubmit = (date) => {
  const pad = (v) => String(v).padStart(2, "0");
  return (
    `${date.getFullYear()}-` +
    `${pad(date.getMonth() + 1)}-` +
    `${pad(date.getDate())} ` +
    `${pad(date.getHours())}:` +
    `${pad(date.getMinutes())}:` +
    `${pad(date.getSeconds())}`
  );
};

export default function FeedbackReviewsPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const modelNameParam = searchParams.get("name") || "";

  const [modelSelected, setModelSelected] = useState("");
  const [means, setMeans] = useState({});
  const [reviewRecords, setReviewRecords] = useState([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [formData, setFormData] = useState(EMPTY_FORM);
  const [about, setAbout] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [isLoadingDetails, setIsLoadingDetails] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [insights, setInsights] = useState(null);
  const [insightsLoading, setInsightsLoading] = useState(false);
  const [insightsError, setInsightsError] = useState("");
  const [detailsError, setDetailsError] = useState("");

  const fetchDetails = async (name) => {
    setIsLoadingDetails(true);
    setDetailsError("");
    try {
      const response = await getModelDetails(name);
      const details = response.data?.model_details || {};
      setMeans(details.means || {});
      setReviewRecords(Array.isArray(details.all_records) ? details.all_records : []);
      if (details.total_rows != null) {
        setTotalUsers(details.total_rows);
      }
    } catch (error) {
      console.error(error);
      setMeans({});
      setReviewRecords([]);
      const errMsg =
        error?.response?.data?.error ||
        error?.message ||
        "Failed to fetch model details";
      setDetailsError(errMsg);
      message.error(errMsg);
    } finally {
      setIsLoadingDetails(false);
    }
  };

  const fetchCount = async (name) => {
    try {
      const response = await feedBackCounts(name);
      const rows = response.data?.[name];
      if (Array.isArray(rows)) {
        setTotalUsers(rows.length);
      }
    } catch (error) {
      console.error(error);
    }
  };

  const fetchReviewInsights = async (name) => {
    setInsightsLoading(true);
    setInsightsError("");
    try {
      const response = await getMarketplaceReviewInsights(name);
      setInsights(response.data || null);
    } catch (error) {
      setInsightsError(
        error?.response?.data?.error ||
          error?.message ||
          "Unable to load AI review insights."
      );
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    if (!modelNameParam) return;
    setModelSelected(modelNameParam);
    fetchDetails(modelNameParam);
    fetchCount(modelNameParam);
    fetchReviewInsights(modelNameParam);
  }, [modelNameParam]);

  const overallRating = useMemo(() => {
    const scores = RATING_FIELDS.map((f) => clampRating(means[f.key])).filter((v) => v > 0);
    if (!scores.length) return 0;
    return scores.reduce((a, b) => a + b, 0) / scores.length;
  }, [means]);

  const ratingDistribution = useMemo(() => {
    const counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    reviewRecords.forEach((record) => {
      const rounded = Math.max(1, Math.min(5, Math.round(recordRating(record))));
      counts[rounded] += 1;
    });
    return counts;
  }, [reviewRecords]);

  const sortedReviews = useMemo(() => {
    return [...reviewRecords].sort((a, b) => {
      const first = new Date(a?.model_created_on || 0).getTime();
      const second = new Date(b?.model_created_on || 0).getTime();
      return second - first;
    });
  }, [reviewRecords]);

  const ratedFieldCount = RATING_FIELDS.filter(
    (f) => clampRating(formData[f.key]) > 0
  ).length;

  const canSubmit =
    ratedFieldCount === RATING_FIELDS.length &&
    about.trim().length > 0 &&
    !isSubmitting;

  const handleSubmit = async () => {
    if (!modelSelected) return message.warning("No model is selected.");
    if (ratedFieldCount < RATING_FIELDS.length) {
      return message.warning("Please rate all five dimensions.");
    }
    if (!about.trim()) return message.warning("Please add a short review.");

    const payload = {
      ...formData,
      model_created_by: localStorage.getItem("username") || "Anonymous",
      model_created_on: formatTimestampForSubmit(new Date()),
      model_name: modelSelected,
      comment: about.trim(),
    };

    setIsSubmitting(true);
    try {
      await inputModelDetails(payload);
      message.success("Review submitted successfully!");
      setFormData(EMPTY_FORM);
      setAbout("");
      setShowForm(false);
      await Promise.all([
        fetchDetails(modelSelected),
        fetchCount(modelSelected),
        fetchReviewInsights(modelSelected),
      ]);
    } catch (error) {
      message.error(`Failed to submit review: ${error?.message || error}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div>
      <PageHeroBanner
        title={modelSelected ? `Reviews: ${modelSelected}` : "Model Reviews & Insights"}
        subtitle="Internal team feedback, multi-dimension evaluation scores, and AI review synthesis"
      />

      <Space direction="vertical" size="large" style={{ width: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
          <Button
            icon={<ArrowLeftOutlined />}
            onClick={() => navigate("/model-market-place")}
          >
            Back to Marketplace
          </Button>
          <Button
            type="primary"
            icon={<EditOutlined />}
            disabled={!modelSelected}
            onClick={() => setShowForm(true)}
          >
            Write a review
          </Button>
        </div>

        {isLoadingDetails ? (
          <LoadingSpinner tip="Loading reviews..." />
        ) : (
          <>
            {detailsError && (
              <Alert
                type="warning"
                showIcon
                message="Could not load review details from get_model_details"
                description={detailsError}
                action={
                  <Button
                    size="small"
                    icon={<ReloadOutlined />}
                    onClick={() => modelSelected && fetchDetails(modelSelected)}
                  >
                    Retry
                  </Button>
                }
              />
            )}
            <Card>
              <Row gutter={[24, 24]} align="middle">
                <Col xs={24} md={7} style={{ textAlign: "center" }}>
                  <Title level={1} style={{ margin: 0, fontSize: 48 }}>
                    {overallRating.toFixed(1)}
                  </Title>
                  <RatingDisplay value={overallRating} size="large" />
                  <div style={{ marginTop: 8 }}>
                    <Text type="secondary">
                      Based on {totalUsers} review{totalUsers === 1 ? "" : "s"}
                    </Text>
                  </div>
                </Col>
                <Col xs={24} md={17}>
                  <Row gutter={[12, 12]}>
                    {RATING_FIELDS.map((field) => (
                      <Col xs={24} sm={12} md={8} key={field.key}>
                        <Card size="small">
                          <Text strong>{field.label}</Text>
                          <div style={{ marginTop: 6 }}>
                            <RatingDisplay value={clampRating(means[field.key])} showNumeric />
                          </div>
                        </Card>
                      </Col>
                    ))}
                  </Row>
                </Col>
              </Row>
            </Card>

            <Row gutter={[16, 16]}>
              <Col xs={24} lg={14}>
                <Card
                  title={
                    <Space>
                      <RobotOutlined />
                      <span>AI Review Insights</span>
                    </Space>
                  }
                  extra={
                    <Button
                      size="small"
                      icon={<ReloadOutlined />}
                      loading={insightsLoading}
                      onClick={() => modelSelected && fetchReviewInsights(modelSelected)}
                    >
                      Retry / Refresh
                    </Button>
                  }
                >
                  {insightsLoading ? (
                    <LoadingSpinner tip="Synthesizing AI insights..." minHeight={120} />
                  ) : insightsError ? (
                    <Alert type="error" message={insightsError} showIcon />
                  ) : !insights || insights.ai_status === "empty" ? (
                    <Empty description="No insights available yet for this model." />
                  ) : (
                    <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                      {insights.statistics && (
                        <Space wrap>
                          <Tag color="blue">
                            Reviews: {insights.statistics.review_count ?? totalUsers}
                          </Tag>
                          <Tag color="geekblue">
                            Avg: {safeNumber(insights.statistics.overall_average).toFixed(2)}
                          </Tag>
                          {insights.statistics.strongest_dimension && (
                            <Tag color="success">
                              Strongest: {formatDimensionText(insights.statistics.strongest_dimension)}
                            </Tag>
                          )}
                          {insights.statistics.weakest_dimension && (
                            <Tag color="warning">
                              Needs focus: {formatDimensionText(insights.statistics.weakest_dimension)}
                            </Tag>
                          )}
                        </Space>
                      )}

                      {insights.ai_insights?.strengths && (
                        <div>
                          <Text strong>Strengths</Text>
                          <Paragraph style={{ marginTop: 4 }}>
                            {formatInsightList(insights.ai_insights.strengths)}
                          </Paragraph>
                        </div>
                      )}

                      {insights.ai_insights?.limitations && (
                        <div>
                          <Text strong>Limitations</Text>
                          <Paragraph style={{ marginTop: 4, marginBottom: 0 }}>
                            {formatInsightList(insights.ai_insights.limitations)}
                          </Paragraph>
                        </div>
                      )}
                    </Space>
                  )}
                </Card>
              </Col>

              <Col xs={24} lg={10}>
                <Card title="Rating Distribution">
                  <Space direction="vertical" size="small" style={{ width: "100%" }}>
                    {[5, 4, 3, 2, 1].map((star) => {
                      const count = ratingDistribution[star] || 0;
                      const pct = reviewRecords.length
                        ? Math.round((count / reviewRecords.length) * 100)
                        : 0;
                      return (
                        <div
                          key={star}
                          style={{ display: "flex", alignItems: "center", gap: 12 }}
                        >
                          <Text style={{ width: 34 }}>{star}★</Text>
                          <Progress percent={pct} style={{ flex: 1 }} showInfo={false} />
                          <Text type="secondary" style={{ width: 36, textAlign: "right" }}>
                            {count}
                          </Text>
                        </div>
                      );
                    })}
                  </Space>
                </Card>
              </Col>
            </Row>

            <Card title={`Internal Reviews (${sortedReviews.length})`}>
              {sortedReviews.length === 0 ? (
                <Empty description="No reviews submitted yet. Be the first to review this model." />
              ) : (
                <List
                  itemLayout="vertical"
                  dataSource={sortedReviews}
                  renderItem={(item, idx) => (
                    <List.Item key={idx}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          flexWrap: "wrap",
                          gap: 8,
                        }}
                      >
                        <Space>
                          <Text strong>{item.model_created_by || "Anonymous"}</Text>
                          <Tag>{formatReviewDate(item.model_created_on)}</Tag>
                        </Space>
                        <RatingDisplay value={recordRating(item)} showNumeric />
                      </div>
                      <Paragraph style={{ marginTop: 8, marginBottom: 8 }}>
                        {item.comment || "-"}
                      </Paragraph>
                      <Space wrap size={4}>
                        {RATING_FIELDS.map((f) => (
                          <Tag key={f.key} color="default">
                            {f.label}: {clampRating(item[f.key]).toFixed(1)}
                          </Tag>
                        ))}
                      </Space>
                    </List.Item>
                  )}
                />
              )}
            </Card>
          </>
        )}
      </Space>

      <Modal
        open={showForm}
        onCancel={() => setShowForm(false)}
        title={`Write a review for ${modelSelected}`}
        onOk={handleSubmit}
        okText="Submit Review"
        confirmLoading={isSubmitting}
        okButtonProps={{ disabled: !canSubmit }}
        width={620}
      >
        <Space direction="vertical" size="middle" style={{ width: "100%", marginTop: 8 }}>
          {RATING_FIELDS.map((field) => (
            <div
              key={field.key}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 16,
              }}
            >
              <div>
                <Text strong>{field.label}</Text>
                <br />
                <Text type="secondary" style={{ fontSize: 12 }}>
                  {field.description}
                </Text>
              </div>
              <Rate
                value={formData[field.key]}
                onChange={(val) =>
                  setFormData((prev) => ({ ...prev, [field.key]: val }))
                }
              />
            </div>
          ))}
          <Divider style={{ margin: "8px 0" }} />
          <div>
            <Text strong>Review Comment (max 600 chars)</Text>
            <TextArea
              rows={4}
              maxLength={600}
              showCount
              value={about}
              onChange={(e) => setAbout(e.target.value)}
              placeholder="Share observations on model accuracy, speed, hallucinations, and cost..."
              style={{ marginTop: 6 }}
            />
          </div>
        </Space>
      </Modal>
    </div>
  );
}
