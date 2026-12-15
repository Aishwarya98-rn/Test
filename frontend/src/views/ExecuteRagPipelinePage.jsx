import React from "react";
import { Button, Card, Space, Table, Tooltip, Typography } from "antd";
import { DeleteOutlined, EditOutlined, PlayCircleOutlined } from "@ant-design/icons";

const { Title } = Typography;

// Preserved verbatim from llmopsv5/pages/execute-RAG-pipeline.js
const tableData = [
  { slno: "1", pipeline: "Deployment_Prod_Pipeline", by: "Karthik", on: "12 Jan 2024 12:34:23", lastrun: "06 Mar 2024 09:23:56" },
  { slno: "2", pipeline: "Deployment_Dev_Pipeline", by: "Karthik", on: "10 Jan 2024 07:00:08", lastrun: "09 Feb 2024 12:23:56" },
  { slno: "3", pipeline: "Deployment_Staging_Pipeline", by: "Karthik", on: "18 Jan 2024 09:12:53", lastrun: "10 Mar 2024 09:54:12" },
  { slno: "4", pipeline: "Deployment_Prod_Pipeline", by: "Anirban", on: "12 Jan 2024 12:34:23", lastrun: "06 Mar 2024 09:23:56" },
  { slno: "5", pipeline: "Deployment_Staging_Pipeline", by: "Anirban", on: "09 Feb 2024 12:20:08", lastrun: "09 Feb 2024 12:23:56" },
  { slno: "6", pipeline: "Deployment_Dev_Pipeline", by: "Ankit", on: "10 Jan 2024 07:00:08", lastrun: "09 Feb 2024 12:23:56" },
];

export function ExecuteRagPipelinePage() {
  const columns = [
    { title: "Sl No.", dataIndex: "slno", key: "slno" },
    { title: "RAG PipeLine", dataIndex: "pipeline", key: "pipeline" },
    { title: "Created By", dataIndex: "by", key: "by" },
    { title: "Created On", dataIndex: "on", key: "on" },
    { title: "Last Run", dataIndex: "lastrun", key: "lastrun" },
    {
      title: "Action",
      key: "action",
      render: () => (
        <Space>
          <Tooltip title="Execute Pipeline">
            <Button type="text" icon={<PlayCircleOutlined style={{ color: "#10B981" }} />} />
          </Tooltip>
          <Tooltip title="Edit Pipeline">
            <Button type="text" icon={<EditOutlined />} />
          </Tooltip>
          <Tooltip title="Delete Pipeline">
            <Button type="text" danger icon={<DeleteOutlined />} />
          </Tooltip>
        </Space>
      ),
    },
  ];

  return (
    <Card>
      <Title level={4} style={{ marginTop: 0 }}>Execute RAG Pipeline</Title>
      <Table rowKey="slno" columns={columns} dataSource={tableData} pagination={false} scroll={{ x: true }} />
    </Card>
  );
}
