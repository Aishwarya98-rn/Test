import React, { useRef, useState } from "react";
import {
  Button,
  Card,
  Dropdown,
  Modal,
  Segmented,
  Space,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  DownloadOutlined,
  FileExcelOutlined,
  FileImageOutlined,
  FileTextOutlined,
  FullscreenOutlined,
  InfoCircleOutlined,
  PlayCircleOutlined,
} from "@ant-design/icons";
import {
  exportChartToCsv,
  exportChartToExcel,
  exportChartToJson,
  exportChartToPng,
  exportChartToSvg,
} from "@/utils/chartExport";
import { useKortexTheme } from "@/theme/ThemeContext";

const { Text } = Typography;

export function AnimatedChartCard({
  title,
  tooltip,
  subtitle,
  exportData = [],
  exportName,
  modeOptions,
  mode,
  onModeChange,
  headerExtra,
  children,
  cardProps = {},
  bare = false,
}) {
  const { isDark } = useKortexTheme();
  const chartContainerRef = useRef(null);
  const [animKey, setAnimKey] = useState(0);
  const [expanded, setExpanded] = useState(false);

  const baseName = exportName || title || "kortex-chart";
  const hasRows = Array.isArray(exportData) && exportData.length > 0;

  const exportMenuItems = [
    {
      key: "csv",
      icon: <FileTextOutlined />,
      label: "Export Data (CSV)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToCsv(exportData, baseName);
        message.success("Exported CSV");
      },
    },
    {
      key: "xlsx",
      icon: <FileExcelOutlined />,
      label: "Export Data (Excel)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToExcel(exportData, baseName);
        message.success("Exported Excel");
      },
    },
    {
      key: "json",
      icon: <FileTextOutlined />,
      label: "Export Data (JSON)",
      disabled: !hasRows,
      onClick: () => {
        exportChartToJson(exportData, baseName);
        message.success("Exported JSON");
      },
    },
    { type: "divider" },
    {
      key: "png",
      icon: <FileImageOutlined />,
      label: "Download Image (PNG)",
      onClick: () => {
        const bg = isDark ? "#111A2E" : "#FFFFFF";
        if (!exportChartToPng(chartContainerRef.current, baseName, bg)) {
          message.warning("Chart image is not available yet.");
        }
      },
    },
    {
      key: "svg",
      icon: <FileImageOutlined />,
      label: "Download Vector (SVG)",
      onClick: () => {
        if (!exportChartToSvg(chartContainerRef.current, baseName)) {
          message.warning("Chart vector is not available yet.");
        }
      },
    },
  ];

  const toolbar = (
    <Space size={6} wrap>
      {headerExtra}
      {Array.isArray(modeOptions) && modeOptions.length > 0 && (
        <Segmented
          size="small"
          value={mode}
          options={modeOptions}
          onChange={onModeChange}
        />
      )}
      <Tooltip title="Replay chart animation">
        <Button
          size="small"
          type="text"
          icon={<PlayCircleOutlined />}
          onClick={() => setAnimKey((k) => k + 1)}
        />
      </Tooltip>
      <Tooltip title="Expand chart">
        <Button
          size="small"
          type="text"
          icon={<FullscreenOutlined />}
          onClick={() => setExpanded(true)}
        />
      </Tooltip>
      <Dropdown menu={{ items: exportMenuItems }} trigger={["click"]} placement="bottomRight">
        <Button size="small" icon={<DownloadOutlined />}>
          Export
        </Button>
      </Dropdown>
    </Space>
  );

  const renderedContent =
    typeof children === "function" ? children({ animKey, isExpanded: false }) : children;
  const renderedExpanded =
    typeof children === "function" ? children({ animKey, isExpanded: true }) : children;

  const headerTitle = (
    <Space size={6}>
      <Text strong>{title}</Text>
      {tooltip && (
        <Tooltip title={tooltip}>
          <InfoCircleOutlined style={{ color: "var(--kpmg-medium)", cursor: "pointer" }} />
        </Tooltip>
      )}
    </Space>
  );

  const innerBody = (
    <>
      {subtitle && (
        <Text type="secondary" style={{ display: "block", marginBottom: 10, fontSize: 12 }}>
          {subtitle}
        </Text>
      )}
      <div ref={chartContainerRef} key={animKey}>
        {renderedContent}
      </div>
    </>
  );

  return (
    <>
      {bare ? (
        <div>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              flexWrap: "wrap",
              gap: 8,
              marginBottom: 8,
            }}
          >
            {headerTitle}
            {toolbar}
          </div>
          {innerBody}
        </div>
      ) : (
        <Card title={headerTitle} extra={toolbar} {...cardProps}>
          {innerBody}
        </Card>
      )}

      <Modal
        open={expanded}
        onCancel={() => setExpanded(false)}
        footer={null}
        width="88vw"
        style={{ maxWidth: 1120 }}
        title={
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", paddingRight: 28 }}>
            {headerTitle}
            <Dropdown menu={{ items: exportMenuItems }} trigger={["click"]}>
              <Button size="small" icon={<DownloadOutlined />}>
                Export Data / Image
              </Button>
            </Dropdown>
          </div>
        }
      >
        <div style={{ paddingTop: 12 }}>{renderedExpanded}</div>
      </Modal>
    </>
  );
}
