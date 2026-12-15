import React, { useMemo, useRef, useState } from "react";
import { useRouter } from "next/router";
import {
  Alert,
  Button,
  Card,
  Dropdown,
  Modal,
  Popconfirm,
  Segmented,
  Space,
  Spin,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  ArrowRightOutlined,
  BarChartOutlined,
  DeleteOutlined,
  DownloadOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FileTextOutlined,
  FullscreenOutlined,
  PlayCircleOutlined,
  ReloadOutlined,
  SettingOutlined,
  TableOutlined,
} from "@ant-design/icons";
import {
  exportChartToCsv,
  exportChartToExcel,
  exportChartToJson,
  exportChartToPng,
  exportChartToSvg,
} from "@/utils/chartExport";
import { useKortexTheme } from "@/theme/ThemeContext";
import { buildWidgetDataset } from "@/utils/widgetRegistry";
import { useNavigate } from "@/utils/navigation";
import { DynamicWidgetRenderer } from "@/components/organisms/DynamicWidgetRenderer";

const { Text } = Typography;

export function DashboardWidgetCard({
  widget,
  liveData,
  index,
  totalCount,
  editMode,
  onMoveLeft,
  onMoveRight,
  onConfigure,
  onRemove,
  onRefreshAiSecurity,
  onDownloadFlaggedReport,
  downloadingFlaggedReport = false,
}) {
  const router = useRouter();
  const { isDark } = useKortexTheme();
  const navigate = useNavigate();
  const containerRef = useRef(null);
  const [viewMode, setViewMode] = useState("visual");
  const [animKey, setAnimKey] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const dataset = useMemo(
    () => buildWidgetDataset(widget, liveData),
    [widget, liveData]
  );

  const baseName = widget?.title || "kortex-widget";
  const exportRows = dataset?.tableRows || dataset?.rows || [];
  const hasRows = exportRows.length > 0;
  const isPureTable = widget?.chartType === "table";
  const isAiSecurity = widget?.sourceId === "ai_security";
  const inlineHeight = isAiSecurity ? 350 : 196;

  const navigateToRagObservability = () => {
    if (!isAiSecurity || editMode) return;
    router.push("/ai-security?tab=rag");
  };

  const exportMenuItems = [
    {
      key: "csv",
      icon: <FileTextOutlined />,
      label: "Export Data (CSV)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToCsv(exportRows, baseName);
        message.success("Exported CSV");
      },
    },
    {
      key: "xlsx",
      icon: <FileExcelOutlined />,
      label: "Export Data (Excel)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToExcel(exportRows, baseName);
        message.success("Exported Excel");
      },
    },
    ...(isAiSecurity && onDownloadFlaggedReport
      ? [
          {
            key: "flagged-report",
            icon: <FileExcelOutlined />,
            label: "Download Flagged Queries Report (Excel)",
            disabled: downloadingFlaggedReport,
            onClick: onDownloadFlaggedReport,
          },
        ]
      : []),
    {
      key: "json",
      icon: <FileTextOutlined />,
      label: "Export Data (JSON)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToJson(exportRows, baseName);
        message.success("Exported JSON");
      },
    },
    { type: "divider" },
    {
      key: "png",
      icon: <FileImageOutlined />,
      label: "Download Image (PNG)",
      disabled: viewMode === "table" || isPureTable,
      onClick: () => {
        const bg = isDark ? "#0F1D36" : "#FFFFFF";
        if (!exportChartToPng(containerRef.current, baseName, bg)) {
          message.warning("Switch to Chart view to export an image.");
        }
      },
    },
    {
      key: "svg",
      icon: <FileImageOutlined />,
      label: "Download Vector (SVG)",
      disabled: viewMode === "table" || isPureTable,
      onClick: () => {
        if (!exportChartToSvg(containerRef.current, baseName)) {
          message.warning("Switch to Chart view to export vector SVG.");
        }
      },
    },
  ];

  const cardActions = (
    <Space size={4} wrap onClick={(e) => e.stopPropagation()}>
      {widget?.sourceId === "recently_deployed" && (
        <Button
          type="link"
          size="small"
          onClick={() => navigate("/model-market-place")}
        >
          View All
        </Button>
      )}
      {editMode && (
        <>
          <Tooltip title="Move earlier">
            <Button
              size="small"
              type="text"
              icon={<ArrowLeftOutlined />}
              disabled={index === 0}
              onClick={onMoveLeft}
            />
          </Tooltip>
          <Tooltip title="Move later">
            <Button
              size="small"
              type="text"
              icon={<ArrowRightOutlined />}
              disabled={index === totalCount - 1}
              onClick={onMoveRight}
            />
          </Tooltip>
        </>
      )}

      {!isPureTable && (
        <Segmented
          size="small"
          value={viewMode}
          onChange={setViewMode}
          options={[
            {
              value: "visual",
              icon: <BarChartOutlined />,
              title: "Chart / Visual View",
            },
            {
              value: "table",
              icon: <TableOutlined />,
              title: "Table Data View",
            },
          ]}
        />
      )}

      {isAiSecurity && onDownloadFlaggedReport && (
        <Tooltip title="Download full flagged queries report with pipeline details">
          <Button
            size="small"
            icon={<DownloadOutlined />}
            loading={downloadingFlaggedReport}
            onClick={onDownloadFlaggedReport}
          >
            Flagged Report
          </Button>
        </Tooltip>
      )}

      {isAiSecurity && onRefreshAiSecurity && (
        <Tooltip title="Refresh AI Security scan">
          <Button
            size="small"
            type="text"
            icon={<ReloadOutlined spin={Boolean(liveData?.aiSecurityLoading)} />}
            onClick={onRefreshAiSecurity}
          />
        </Tooltip>
      )}

      {!isPureTable && viewMode === "visual" && (
        <Tooltip title="Replay animation">
          <Button
            size="small"
            type="text"
            icon={<PlayCircleOutlined />}
            onClick={() => setAnimKey((k) => k + 1)}
          />
        </Tooltip>
      )}

      <Tooltip title="Configure widget">
        <Button
          size="small"
          type="text"
          icon={<SettingOutlined />}
          onClick={onConfigure}
        />
      </Tooltip>

      <Tooltip title="Expand widget">
        <Button
          size="small"
          type="text"
          icon={<FullscreenOutlined />}
          onClick={() => setExpanded(true)}
        />
      </Tooltip>

      <Dropdown menu={{ items: exportMenuItems }} trigger={["click"]} placement="bottomRight">
        <Button size="small" type="text" icon={<DownloadOutlined />} title="Export" />
      </Dropdown>

      {editMode && (
        <Popconfirm
          title="Remove widget from dashboard?"
          onConfirm={onRemove}
          okText="Remove"
        >
          <Button size="small" type="text" danger icon={<DeleteOutlined />} />
        </Popconfirm>
      )}
    </Space>
  );

  return (
    <>
      <Card
        size="small"
        hoverable={isAiSecurity && !editMode}
        onClick={
          isAiSecurity && !editMode && viewMode === "visual"
            ? navigateToRagObservability
            : undefined
        }
        title={
          <Space
            size={6}
            style={isAiSecurity && !editMode ? { cursor: "pointer" } : undefined}
            onClick={(e) => {
              if (isAiSecurity && !editMode) {
                e.stopPropagation();
                navigateToRagObservability();
              }
            }}
          >
            <Text strong style={{ fontSize: 13.5 }}>
              {widget.title}
            </Text>
          </Space>
        }
        extra={cardActions}
        style={{
          height: "100%",
          cursor: isAiSecurity && !editMode && viewMode === "visual" ? "pointer" : undefined,
        }}
        styles={{
          header: { padding: "6px 12px", minHeight: 38 },
          body: { padding: "10px 12px" },
        }}
      >
        <div ref={containerRef} key={animKey}>
          {isAiSecurity && liveData?.aiSecurityLoading && !hasRows ? (
            <div style={{ height: inlineHeight, display: "flex", alignItems: "center", justifyContent: "center" }}>
              <Spin tip="Scanning RAG pipelines..." />
            </div>
          ) : isAiSecurity && liveData?.aiSecurityError && !hasRows ? (
            <div onClick={(e) => e.stopPropagation()}>
              <Alert
                type="warning"
                showIcon
                message="Unable to load AI Security data"
                description={liveData.aiSecurityError}
                action={
                  onRefreshAiSecurity ? (
                    <Button size="small" onClick={onRefreshAiSecurity}>
                      Retry
                    </Button>
                  ) : null
                }
              />
            </div>
          ) : (
            <DynamicWidgetRenderer
              widget={widget}
              dataset={dataset}
              viewMode={viewMode}
              height={inlineHeight}
            />
          )}
        </div>
      </Card>

      <Modal
        open={expanded}
        onCancel={() => setExpanded(false)}
        footer={null}
        width="88vw"
        style={{ maxWidth: 1120 }}
        title={
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              paddingRight: 28,
            }}
          >
            <Text strong>{widget.title}</Text>
            <Space>
              {!isPureTable && (
                <Segmented
                  size="small"
                  value={viewMode}
                  onChange={setViewMode}
                  options={[
                    { value: "visual", icon: <BarChartOutlined />, label: "Visual" },
                    { value: "table", icon: <TableOutlined />, label: "Table" },
                  ]}
                />
              )}
              <Dropdown menu={{ items: exportMenuItems }} trigger={["click"]}>
                <Button size="small" icon={<DownloadOutlined />}>
                  Export
                </Button>
              </Dropdown>
            </Space>
          </div>
        }
      >
        <div style={{ paddingTop: 12 }}>
          <DynamicWidgetRenderer
            widget={widget}
            dataset={dataset}
            viewMode={viewMode}
            height={440}
          />
        </div>
      </Modal>
    </>
  );
}
