import React, { useState } from "react";
import {
  Button,
  Card,
  Col,
  Input,
  Popconfirm,
  Row,
  Space,
  Switch,
  Tag,
  Typography,
} from "antd";
import {
  AppstoreAddOutlined,
  BarChartOutlined,
  CheckOutlined,
  CloseOutlined,
  DeleteOutlined,
  EditOutlined,
  LineChartOutlined,
  PieChartOutlined,
  PlusOutlined,
  ReloadOutlined,
  TableOutlined,
} from "@ant-design/icons";
import { VISUALIZATION_TYPES } from "@/utils/widgetRegistry";

const { Text } = Typography;

const VIZ_ICONS = {
  bar: <BarChartOutlined />,
  "stacked-bar": <BarChartOutlined />,
  "horizontal-bar": <BarChartOutlined />,
  line: <LineChartOutlined />,
  area: <LineChartOutlined />,
  pie: <PieChartOutlined />,
  kpi: <AppstoreAddOutlined />,
  table: <TableOutlined />,
  cards: <AppstoreAddOutlined />,
};

export function DashboardToolbar({
  dashboards,
  activeDashboard,
  editMode,
  showLibrary,
  onSelectDashboard,
  onCreateDashboard,
  onDeleteDashboard,
  onResetDefault,
  onToggleEditMode,
  onToggleLibrary,
  onOpenBuilder,
  onQuickAddType,
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newName, setNewName] = useState("");

  const handleCreate = () => {
    const trimmed = newName.trim();
    if (!trimmed) return;
    onCreateDashboard(trimmed);
    setNewName("");
    setIsCreating(false);
  };

  return (
    <Space direction="vertical" size={8} style={{ width: "100%", marginBottom: 12 }}>
      <Card size="small" styles={{ body: { padding: "8px 12px" } }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            flexWrap: "wrap",
            gap: 10,
          }}
        >
          <Space wrap size={6}>
            {dashboards.map((d) => {
              const isActive = d.id === activeDashboard?.id;
              return (
                <Button
                  key={d.id}
                  size="small"
                  type={isActive ? "primary" : "default"}
                  onClick={() => onSelectDashboard(d.id)}
                >
                  {d.name}
                </Button>
              );
            })}

            {isCreating ? (
              <Space size={4}>
                <Input
                  size="small"
                  style={{ width: 170 }}
                  placeholder="Dashboard name..."
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onPressEnter={handleCreate}
                  autoFocus
                />
                <Button
                  size="small"
                  type="primary"
                  icon={<CheckOutlined />}
                  onClick={handleCreate}
                />
                <Button
                  size="small"
                  icon={<CloseOutlined />}
                  onClick={() => setIsCreating(false)}
                />
              </Space>
            ) : (
              <Button
                size="small"
                type="dashed"
                icon={<PlusOutlined />}
                onClick={() => setIsCreating(true)}
              >
                New Dashboard
              </Button>
            )}
          </Space>

          <Space wrap size={8}>
            <Tag color="blue">
              {activeDashboard?.widgets?.length || 0} widgets
            </Tag>

            <Space size={4}>
              <EditOutlined style={{ fontSize: 13 }} />
              <Text style={{ fontSize: 12.5 }}>Customize</Text>
              <Switch size="small" checked={editMode} onChange={onToggleEditMode} />
            </Space>

            <Button
              size="small"
              onClick={onToggleLibrary}
              type={showLibrary ? "primary" : "default"}
              ghost={showLibrary}
            >
              {showLibrary ? "Hide Library" : "Quick Library"}
            </Button>

            <Button
              size="small"
              type="primary"
              icon={<AppstoreAddOutlined />}
              onClick={onOpenBuilder}
            >
              + Add Widget
            </Button>

            <Popconfirm
              title="Reset current dashboard to default Kortex widgets?"
              onConfirm={onResetDefault}
            >
              <Button size="small" icon={<ReloadOutlined />} title="Reset layout" />
            </Popconfirm>

            {dashboards.length > 1 && activeDashboard && (
              <Popconfirm
                title={`Delete "${activeDashboard.name}"?`}
                onConfirm={() => onDeleteDashboard(activeDashboard.id)}
              >
                <Button size="small" danger icon={<DeleteOutlined />} />
              </Popconfirm>
            )}
          </Space>
        </div>
      </Card>

      {showLibrary && (
        <Card
          size="small"
          title="Quick Widget Library — click a chart or table format to configure & add"
        >
          <Row gutter={[10, 10]}>
            {VISUALIZATION_TYPES.map((wt) => (
              <Col xs={12} sm={8} md={6} lg={4} key={wt.type}>
                <Card
                  hoverable
                  size="small"
                  onClick={() => onQuickAddType(wt)}
                  styles={{ body: { padding: "10px 12px" } }}
                >
                  <Space direction="vertical" size={2} style={{ width: "100%" }}>
                    <Space size={6}>
                      <span style={{ color: "var(--kpmg-cobalt)", fontSize: 15 }}>
                        {VIZ_ICONS[wt.type] || <BarChartOutlined />}
                      </span>
                      <Text strong style={{ fontSize: 12.5 }}>
                        {wt.label}
                      </Text>
                    </Space>
                    <Text type="secondary" style={{ fontSize: 11 }}>
                      {wt.description}
                    </Text>
                  </Space>
                </Card>
              </Col>
            ))}
          </Row>
        </Card>
      )}
    </Space>
  );
}
