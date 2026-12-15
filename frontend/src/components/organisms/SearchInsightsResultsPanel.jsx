import React from "react";
import { Alert, Card, Col, Collapse, Row, Space, Tag, Typography } from "antd";
import {
  AppstoreOutlined,
  ArrowRightOutlined,
  CalendarOutlined,
  CheckCircleOutlined,
  FileSearchOutlined,
  FilterOutlined,
  FolderOpenOutlined,
  LinkOutlined,
  SearchOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { MetricStatCard } from "@/components/molecules/MetricStatCard";

const { Text } = Typography;

const asArray = (value) => (Array.isArray(value) ? value : []);

const titleCase = (value) =>
  String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());

const displayValue = (value) => {
  if (value === null || value === undefined || value === "") return "N/A";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "number") return Number.isInteger(value) ? String(value) : value.toFixed(3);
  if (typeof value === "boolean") return value ? "Yes" : "No";
  if (typeof value === "object") return JSON.stringify(value);
  return String(value);
};

const scoreText = (value) => (typeof value === "number" ? value.toFixed(3) : "N/A");

function locatorText(locator, source) {
  const parts = [];
  if (source?.sheet_name) parts.push(`Sheet: ${source.sheet_name}`);
  if (locator?.sheet_name && locator.sheet_name !== source?.sheet_name) {
    parts.push(`Sheet: ${locator.sheet_name}`);
  }
  if (locator?.page_number) parts.push(`Page: ${locator.page_number}`);
  if (locator?.row_number) parts.push(`Row: ${locator.row_number}`);
  if (locator?.paragraph_number) parts.push(`Paragraph: ${locator.paragraph_number}`);
  if (locator?.line_start) {
    if (locator.line_end && locator.line_end !== locator.line_start) {
      parts.push(`Lines: ${locator.line_start}-${locator.line_end}`);
    } else {
      parts.push(`Line: ${locator.line_start}`);
    }
  }
  return parts.join(" • ");
}

export function SearchInsightsResultsPanel({ result }) {
  if (!result) return null;

  const summary = result.result_summary || {};
  const collection = result.collection || {};
  const intelligence = result.intelligence || {};
  const relationships = asArray(intelligence.relationships?.relationships);
  const interpretation = result.query_interpretation;
  const datasets = asArray(interpretation?.datasets);
  const insights = asArray(result.insights);
  const themes = asArray(result.themes?.themes);
  const timeline = asArray(intelligence.timeline);
  const evidence = asArray(result.evidence);
  const limitations = asArray(result.limitations);
  const warnings = asArray(result.warnings);

  const filesLoaded = collection.files_loaded ?? summary.files_loaded ?? asArray(collection.loaded_files).length;
  const structuredMatched = summary.structured_records_matched ?? 0;
  const documentRanked = summary.document_records_ranked ?? 0;
  const returned = summary.records_returned ?? evidence.length;

  return (
    <Space direction="vertical" style={{ width: "100%" }} size={16}>
      <Alert
        type="success"
        showIcon
        message={
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <Text strong>Search Insights completed</Text>
            <Tag color="green">{result.version || "V2"}</Tag>
          </div>
        }
      />

      <Row gutter={[12, 12]}>
        <Col xs={12} lg={6}>
          <MetricStatCard
            icon={<FolderOpenOutlined style={{ fontSize: 18 }} />}
            label="Files loaded"
            value={displayValue(filesLoaded)}
            helper={asArray(collection.formats).join(", ")}
          />
        </Col>
        <Col xs={12} lg={6}>
          <MetricStatCard
            icon={<AppstoreOutlined style={{ fontSize: 18 }} />}
            label="Records loaded"
            value={displayValue(summary.records_loaded ?? 0)}
          />
        </Col>
        <Col xs={12} lg={6}>
          <MetricStatCard
            icon={<SearchOutlined style={{ fontSize: 18 }} />}
            label="Matches"
            value={displayValue(structuredMatched + documentRanked)}
            helper={`${structuredMatched} structured • ${documentRanked} document`}
          />
        </Col>
        <Col xs={12} lg={6}>
          <MetricStatCard
            icon={<LinkOutlined style={{ fontSize: 18 }} />}
            label="Evidence"
            value={displayValue(returned)}
            helper="Ranked and source-linked"
          />
        </Col>
      </Row>

      {interpretation && (interpretation.scope || datasets.length > 0) && (
        <Card title="Query interpretation" extra={<Text type="secondary" style={{ fontSize: 12 }}>Deterministic operations</Text>}>
          {interpretation.scope && (
            <Tag color="blue" style={{ marginBottom: 12 }}>
              Scope: {titleCase(interpretation.scope)}
            </Tag>
          )}
          <Row gutter={[12, 12]}>
            {datasets.map((dataset, idx) => {
              const plan = dataset?.plan || dataset || {};
              return (
                <Col xs={24} lg={12} key={dataset.dataset_id || dataset.file_name || idx}>
                  <Card size="small">
                    <Space style={{ marginBottom: 8 }}>
                      <FilterOutlined style={{ fontSize: 15 }} />
                      <Text strong>{dataset.file_name || dataset.dataset_name || `Dataset ${idx + 1}`}</Text>
                    </Space>
                    {plan.intent && (
                      <div style={{ marginBottom: 8 }}>
                        <Text strong>Intent:</Text> {titleCase(plan.intent)}
                      </div>
                    )}
                    {asArray(plan.filters).length > 0 && (
                      <div style={{ marginBottom: 8 }}>
                        <Text strong style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Filters</Text>
                        <Space wrap>
                          {asArray(plan.filters).map((f, i) => (
                            <Tag key={`${f.field}-${i}`}>{`${f.field} ${f.operator} ${displayValue(f.value)}`}</Tag>
                          ))}
                        </Space>
                      </div>
                    )}
                    {asArray(plan.requested_analyses).length > 0 && (
                      <div>
                        <Text strong style={{ fontSize: 12, display: "block", marginBottom: 4 }}>Analyses</Text>
                        <Space wrap>
                          {asArray(plan.requested_analyses).map((a, i) => (
                            <Tag key={`${a}-${i}`} color="geekblue">{titleCase(a)}</Tag>
                          ))}
                        </Space>
                      </div>
                    )}
                  </Card>
                </Col>
              );
            })}
          </Row>
        </Card>
      )}

      {insights.length > 0 && (
        <Card title="Key insights" extra={<Text type="secondary" style={{ fontSize: 12 }}>Matching cohort findings</Text>}>
          <Row gutter={[12, 12]}>
            {insights.map((item, idx) => (
              <Col xs={24} lg={12} key={item.insight_id || item.finding_id || idx}>
                <Card size="small">
                  <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                    <Text strong>{item.title || item.label || titleCase(item.type || "Insight")}</Text>
                    {item.type && <Tag>{titleCase(item.type)}</Tag>}
                  </div>
                  <div style={{ marginTop: 8, fontSize: 13 }}>
                    {item.statement || item.description || item.summary || displayValue(item.value)}
                  </div>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}

      {themes.length > 0 && (
        <Card title="Themes" extra={<Text type="secondary" style={{ fontSize: 12 }}>Local MiniLM clustering</Text>}>
          <Row gutter={[12, 12]}>
            {themes.map((theme, idx) => {
              const evidenceIds = asArray(theme.evidence_ids);
              const sources = asArray(theme.sources);
              const terms = asArray(theme.terms);
              return (
                <Col xs={24} lg={12} key={theme.theme_id || idx}>
                  <Card size="small">
                    <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                      <div>
                        <Text strong>{theme.label || `Theme ${idx + 1}`}</Text>
                        <div style={{ fontSize: 12, color: "var(--kortex-text-muted)" }}>
                          {theme.member_count ?? evidenceIds.length} evidence • {theme.source_count ?? sources.length} sources
                        </div>
                      </div>
                      <Tag>{theme.theme_id || `T${idx + 1}`}</Tag>
                    </div>
                    {terms.length > 0 && (
                      <Space wrap style={{ marginTop: 10 }}>
                        {terms.map((t, ti) => <Tag key={`${t}-${ti}`}>{t}</Tag>)}
                      </Space>
                    )}
                    <div style={{ fontSize: 12, marginTop: 8 }}>Evidence: {evidenceIds.join(", ")}</div>
                    {typeof theme.average_similarity === "number" && (
                      <Text type="secondary" style={{ fontSize: 12 }}>
                        Similarity: {theme.average_similarity.toFixed(3)}
                      </Text>
                    )}
                  </Card>
                </Col>
              );
            })}
          </Row>
        </Card>
      )}

      {timeline.length > 0 && (
        <Card title="Timeline">
          <Space direction="vertical" style={{ width: "100%" }} size={10}>
            {timeline.map((ev, idx) => (
              <Card size="small" key={`${ev.evidence_id}-${ev.date}-${idx}`}>
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <Space>
                    <CalendarOutlined style={{ fontSize: 16 }} />
                    <Text strong>{ev.date || ev.raw_date || "Undated"}</Text>
                  </Space>
                  <Tag>{ev.evidence_id}</Tag>
                </div>
                <div style={{ marginTop: 8, fontSize: 13 }}>{ev.text}</div>
              </Card>
            ))}
          </Space>
        </Card>
      )}

      {relationships.length > 0 && (
        <Card title="Changes and differences" extra={<Text type="secondary" style={{ fontSize: 12 }}>Candidate relationships only</Text>}>
          <Space direction="vertical" style={{ width: "100%" }} size={10}>
            {relationships.map((rel, idx) => {
              const title =
                rel.type === "potential_conflict"
                  ? "Potential conflict"
                  : rel.type === "changed_over_time"
                    ? "Changed over time"
                    : "Scoped difference";
              const tagColor =
                rel.type === "potential_conflict"
                  ? "error"
                  : rel.type === "changed_over_time"
                    ? "processing"
                    : "warning";
              const m = rel.measurement || {};
              return (
                <Card size="small" key={rel.relationship_id || idx}>
                  <div style={{ display: "flex", justifyContent: "space-between" }}>
                    <Tag color={tagColor}>{title}</Tag>
                    <Text type="secondary" style={{ fontSize: 12 }}>{rel.relationship_id}</Text>
                  </div>
                  <Space style={{ marginTop: 10, fontWeight: 600 }}>
                    <span>{`${displayValue(m.left_value)} ${m.unit || ""}`}</span>
                    <ArrowRightOutlined style={{ fontSize: 15 }} />
                    <span>{`${displayValue(m.right_value)} ${m.unit || ""}`}</span>
                  </Space>
                  <Row gutter={[10, 10]} style={{ marginTop: 10 }}>
                    <Col xs={24} lg={12}>
                      <Card size="small">
                        <Text strong style={{ fontSize: 12 }}>
                          {rel.left?.evidence_id}{rel.left?.date ? ` • ${rel.left.date}` : ""}
                        </Text>
                        <div style={{ fontSize: 12, marginTop: 4 }}>{rel.left?.text}</div>
                      </Card>
                    </Col>
                    <Col xs={24} lg={12}>
                      <Card size="small">
                        <Text strong style={{ fontSize: 12 }}>
                          {rel.right?.evidence_id}{rel.right?.date ? ` • ${rel.right.date}` : ""}
                        </Text>
                        <div style={{ fontSize: 12, marginTop: 4 }}>{rel.right?.text}</div>
                      </Card>
                    </Col>
                  </Row>
                  {rel.rationale && (
                    <Text type="secondary" style={{ display: "block", fontSize: 12, marginTop: 8 }}>
                      {rel.rationale}
                    </Text>
                  )}
                </Card>
              );
            })}
          </Space>
        </Card>
      )}

      {evidence.length > 0 && (
        <Card title="Evidence" extra={<Text type="secondary" style={{ fontSize: 12 }}>Ranked, source-preserving evidence</Text>}>
          <Space direction="vertical" style={{ width: "100%" }} size={12}>
            {evidence.map((item, idx) => {
              const source = item.source || {};
              const locator = item.locator || {};
              const location = locatorText(locator, source);
              const data = item.data && typeof item.data === "object" ? item.data : null;
              return (
                <Card size="small" key={item.evidence_id || idx}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                    <div>
                      <Space>
                        <FileSearchOutlined style={{ fontSize: 16 }} />
                        <Text strong>{item.evidence_id || `Evidence ${idx + 1}`}</Text>
                        <Text>{source.file_name || item.file_name || "Source"}</Text>
                      </Space>
                      {location && <div style={{ fontSize: 12, color: "var(--kortex-text-muted)", marginTop: 4 }}>{location}</div>}
                    </div>
                    <Tag color="blue">Score {scoreText(item.search_score)}</Tag>
                  </div>

                  {item.excerpt && (
                    <div style={{ marginTop: 10, whiteSpace: "pre-wrap", fontSize: 13 }}>{item.excerpt}</div>
                  )}

                  {data && (
                    <Row gutter={[8, 8]} style={{ marginTop: 10 }}>
                      {Object.entries(data).slice(0, 12).map(([k, v]) => (
                        <Col xs={24} sm={12} key={k}>
                          <div style={{ fontSize: 12, padding: 6, borderRadius: 6, background: "var(--kortex-surface-alt)" }}>
                            <strong>{titleCase(k)}:</strong> {displayValue(v)}
                          </div>
                        </Col>
                      ))}
                    </Row>
                  )}

                  <Collapse
                    ghost
                    size="small"
                    style={{ marginTop: 8 }}
                    items={[
                      {
                        key: "why",
                        label: <Text strong style={{ fontSize: 12 }}>Why this result?</Text>,
                        children: (
                          <Row gutter={12} style={{ fontSize: 12 }}>
                            <Col span={8}>Semantic: {scoreText(item.semantic_score)}</Col>
                            <Col span={8}>Keyword: {scoreText(item.keyword_score)}</Col>
                            <Col span={8}>Rank: {item.rank ?? idx + 1}</Col>
                          </Row>
                        ),
                      },
                    ]}
                  />
                </Card>
              );
            })}
          </Space>
        </Card>
      )}

      {limitations.length > 0 && (
        <Card title="Limitations">
          <Space direction="vertical" style={{ width: "100%" }}>
            {limitations.map((item, idx) => (
              <Alert
                key={idx}
                type="info"
                showIcon
                icon={<CheckCircleOutlined style={{ fontSize: 16 }} />}
                message={typeof item === "string" ? item : item.message || JSON.stringify(item)}
              />
            ))}
          </Space>
        </Card>
      )}

      {warnings.length > 0 && (
        <Card title="Warnings">
          <Space direction="vertical" style={{ width: "100%" }}>
            {warnings.map((item, idx) => (
              <Alert
                key={idx}
                type="warning"
                showIcon
                icon={<WarningOutlined style={{ fontSize: 16 }} />}
                message={typeof item === "string" ? item : item.message || JSON.stringify(item)}
              />
            ))}
          </Space>
        </Card>
      )}
    </Space>
  );
}
