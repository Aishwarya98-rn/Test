import React, { useEffect, useMemo, useState } from "react";
import {
  Button,
  Card,
  Checkbox,
  Col,
  Divider,
  Input,
  Modal,
  Row,
  Segmented,
  Select,
  Space,
  Tag,
  Typography,
} from "antd";
import {
  AppstoreAddOutlined,
  BarChartOutlined,
  CheckOutlined,
  LineChartOutlined,
  PieChartOutlined,
  TableOutlined,
} from "@ant-design/icons";
import {
  VISUALIZATION_TYPES,
  WIDGET_DATA_SOURCES,
  buildWidgetDataset,
  getAvailableItemsForSource,
  getAvailableParamsForSource,
} from "@/utils/widgetRegistry";
import { DynamicWidgetRenderer } from "@/components/organisms/DynamicWidgetRenderer";

const { Text } = Typography;

const WIDTH_OPTIONS = [
  { label: "Compact (1/3)", value: 8 },
  { label: "Half (1/2)", value: 12 },
  { label: "Wide (2/3)", value: 16 },
  { label: "Full Row", value: 24 },
];

export function WidgetBuilderModal({
  open,
  editingWidget = null,
  presetChartType = null,
  liveData,
  onSave,
  onClose,
}) {
  const [sourceId, setSourceId] = useState("model_summary");
  const [chartType, setChartType] = useState("bar");
  const [title, setTitle] = useState("Models by Environment");
  const [selectedItems, setSelectedItems] = useState([]);
  const [selectedParams, setSelectedParams] = useState([]);
  const [timeWindow, setTimeWindow] = useState("all");
  const [span, setSpan] = useState(12);

  useEffect(() => {
    if (!open) return;
    if (editingWidget) {
      setSourceId(editingWidget.sourceId || "model_summary");
      setChartType(editingWidget.chartType || "bar");
      setTitle(editingWidget.title || "Custom Widget");
      setSelectedItems(editingWidget.config?.selectedItems || []);
      setSelectedParams(editingWidget.config?.selectedParams || []);
      setTimeWindow(editingWidget.config?.timeWindow || "all");
      setSpan(editingWidget.span || 12);
    } else {
      const targetType = presetChartType || "bar";
      const matchingSrc =
        Object.values(WIDGET_DATA_SOURCES).find((src) =>
          src.supportedViews?.includes(targetType)
        ) || WIDGET_DATA_SOURCES.model_summary;
      const vizDef = VISUALIZATION_TYPES.find((v) => v.type === targetType);
      setSourceId(matchingSrc.id);
      setChartType(targetType);
      setTitle(`${matchingSrc.label}`);
      setSelectedItems([]);
      if (matchingSrc.id === "model_drift") {
        setSelectedParams((liveData?.driftData || []).map((d) => d.name));
      } else {
        setSelectedParams(matchingSrc.defaultParams || []);
      }
      setTimeWindow("all");
      setSpan(vizDef?.defaultSpan || 12);
    }
  }, [open, editingWidget, presetChartType, liveData]);

  const sourceDef = WIDGET_DATA_SOURCES[sourceId] || WIDGET_DATA_SOURCES.model_summary;
  const availableItems = useMemo(
    () => getAvailableItemsForSource(sourceId, liveData),
    [sourceId, liveData]
  );
  const availableParams = useMemo(
    () => getAvailableParamsForSource(sourceId, liveData),
    [sourceId, liveData]
  );

  const handleSourceChange = (nextSourceId) => {
    const nextDef = WIDGET_DATA_SOURCES[nextSourceId];
    setSourceId(nextSourceId);
    if (nextDef) {
      setTitle(nextDef.label);
      const supported = nextDef.supportedViews || [];
      if (!supported.includes(chartType)) {
        setChartType(nextDef.defaultView || supported[0] || "bar");
      }
      setSelectedItems([]);
      if (nextSourceId === "model_drift") {
        setSelectedParams((liveData?.driftData || []).map((d) => d.name));
      } else {
        setSelectedParams(nextDef.defaultParams || []);
      }
    }
  };

  const supportedVizOptions = useMemo(() => {
    const supported = sourceDef.supportedViews || [];
    return VISUALIZATION_TYPES.filter((v) => supported.includes(v.type));
  }, [sourceDef]);

  const previewWidget = useMemo(
    () => ({
      id: editingWidget?.id || "preview-widget",
      title: title.trim() || sourceDef.label,
      sourceId,
      chartType,
      span,
      config: {
        selectedItems,
        selectedParams,
        timeWindow,
      },
    }),
    [editingWidget, title, sourceDef.label, sourceId, chartType, span, selectedItems, selectedParams, timeWindow]
  );

  const previewDataset = useMemo(
    () => buildWidgetDataset(previewWidget, liveData),
    [previewWidget, liveData]
  );

  const handleConfirm = () => {
    onSave({
      ...(editingWidget || {}),
      id: editingWidget?.id || `widget-${Date.now()}`,
      title: title.trim() || sourceDef.label,
      sourceId,
      chartType,
      span,
      config: {
        selectedItems,
        selectedParams,
        timeWindow,
      },
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      width={1040}
      destroyOnClose
      title={
        <Space>
          <AppstoreAddOutlined style={{ color: "var(--kpmg-cobalt)" }} />
          <span>{editingWidget ? "Configure Dashboard Widget" : "Kortex Widget Builder"}</span>
        </Space>
      }
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" icon={<CheckOutlined />} onClick={handleConfirm}>
          {editingWidget ? "Save Widget Changes" : "Add to Dashboard"}
        </Button>,
      ]}
    >
      <Row gutter={[20, 20]} style={{ marginTop: 8 }}>
        <Col xs={24} lg={11}>
          <Space direction="vertical" size="middle" style={{ width: "100%" }}>
            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                1. Widget Title
              </Text>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Marketing & Sales Model Deployment"
              />
            </div>

            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                2. Feature / Data Source
              </Text>
              <Select
                style={{ width: "100%" }}
                value={sourceId}
                onChange={handleSourceChange}
                options={Object.values(WIDGET_DATA_SOURCES).map((src) => ({
                  value: src.id,
                  label: src.label,
                }))}
              />
              <Text type="secondary" style={{ fontSize: 12, display: "block", marginTop: 4 }}>
                {sourceDef.description}
              </Text>
            </div>

            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                3. Visualization Type (Chart or Table)
              </Text>
              <Select
                style={{ width: "100%" }}
                value={chartType}
                onChange={setChartType}
                options={supportedVizOptions.map((v) => ({
                  value: v.type,
                  label: `${v.label} — ${v.description}`,
                }))}
              />
            </div>

            {availableItems.length > 0 && (
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    marginBottom: 6,
                  }}
                >
                  <Text strong>
                    4. Filter {sourceDef.categoryLabel}s ({selectedItems.length === 0 ? "All" : `${selectedItems.length} selected`})
                  </Text>
                  <Space size={4}>
                    <Button
                      size="small"
                      type="link"
                      onClick={() => setSelectedItems(availableItems)}
                    >
                      Select All
                    </Button>
                    <Button
                      size="small"
                      type="link"
                      onClick={() => setSelectedItems([])}
                    >
                      All (Auto)
                    </Button>
                  </Space>
                </div>
                <Card
                  size="small"
                  styles={{ body: { padding: "10px 12px", maxHeight: 130, overflowY: "auto" } }}
                >
                  <Checkbox.Group
                    value={selectedItems}
                    onChange={setSelectedItems}
                    style={{ width: "100%" }}
                  >
                    <Row gutter={[8, 6]}>
                      {availableItems.map((item) => (
                        <Col span={12} key={item}>
                          <Checkbox value={item}>{item}</Checkbox>
                        </Col>
                      ))}
                    </Row>
                  </Checkbox.Group>
                </Card>
              </div>
            )}

            {availableParams.length > 0 && (
              <div>
                <Text strong style={{ display: "block", marginBottom: 6 }}>
                  5. Parameters / Series ({selectedParams.length} selected)
                </Text>
                <Card size="small" styles={{ body: { padding: "10px 12px" } }}>
                  <Checkbox.Group
                    value={selectedParams}
                    onChange={setSelectedParams}
                    style={{ width: "100%" }}
                  >
                    <Row gutter={[8, 6]}>
                      {availableParams.map((p) => (
                        <Col span={12} key={p.key}>
                          <Checkbox value={p.key}>{p.label}</Checkbox>
                        </Col>
                      ))}
                    </Row>
                  </Checkbox.Group>
                </Card>
              </div>
            )}

            {sourceId === "model_drift" && (
              <div>
                <Text strong style={{ display: "block", marginBottom: 6 }}>
                  Time Window
                </Text>
                <Segmented
                  block
                  value={timeWindow}
                  onChange={setTimeWindow}
                  options={[
                    { label: "Full Year", value: "all" },
                    { label: "Last 6 Months", value: "6m" },
                    { label: "H1 (Jan-Jun)", value: "h1" },
                    { label: "H2 (Jul-Dec)", value: "h2" },
                  ]}
                />
              </div>
            )}

            <div>
              <Text strong style={{ display: "block", marginBottom: 6 }}>
                Dashboard Card Width
              </Text>
              <Segmented
                block
                value={span}
                onChange={setSpan}
                options={WIDTH_OPTIONS}
              />
            </div>
          </Space>
        </Col>

        <Col xs={24} lg={13}>
          <Card
            title={
              <Space>
                {chartType === "table" ? (
                  <TableOutlined />
                ) : chartType === "pie" ? (
                  <PieChartOutlined />
                ) : chartType === "line" || chartType === "area" ? (
                  <LineChartOutlined />
                ) : (
                  <BarChartOutlined />
                )}
                <span>Live Preview: {previewWidget.title}</span>
              </Space>
            }
            extra={<Tag color="blue">{sourceDef.label}</Tag>}
            style={{ height: "100%" }}
          >
            <DynamicWidgetRenderer
              widget={previewWidget}
              dataset={previewDataset}
              height={320}
            />
            <Divider style={{ margin: "14px 0 8px" }} />
            <Text type="secondary" style={{ fontSize: 12 }}>
              Selected items: <strong>{selectedItems.length ? selectedItems.join(", ") : "All available"}</strong>
              {" • "}
              Records: <strong>{previewDataset.rows?.length || 0}</strong>
            </Text>
          </Card>
        </Col>
      </Row>
    </Modal>
  );
}
