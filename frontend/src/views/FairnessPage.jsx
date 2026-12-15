import React, { useEffect, useState } from "react";
import { Card, Select, Space, Table, Tabs, Typography } from "antd";
import { useLocation } from "@/utils/navigation";

const { Text } = Typography;

// Preserved verbatim from llmopsv5/pages/fairness.js
const tableData = [
  { Feature: "Disprate Impact", Score: "10" },
  { Feature: "Statistical Parity Difference", Score: "20" },
  { Feature: "Equal Opportunity Difference", Score: "30" },
  { Feature: "Average Odds Diffrence", Score: "40" },
  { Feature: "Theil Index", Score: "50" },
  { Feature: "Consistency", Score: "60" },
];

const tableData1 = [
  { Feature: "Disprate impact", Score: "10" },
  { Feature: "Equalized Odds", Score: "20" },
  { Feature: "Demographic Parity", Score: "30" },
  { Feature: "Fairness through Awareness", Score: "40" },
];

const tableData2 = [
  { Feature: "Disprate impact", Score: "10" },
  { Feature: "Equalized Odds", Score: "20" },
  { Feature: "Demographic Parity", Score: "30" },
  { Feature: "Predictive Parity", Score: "40" },
  { Feature: "Fairness through Awareness", Score: "50" },
];

export function FairnessPage() {
  const location = useLocation();
  const [activeTab, setActiveTab] = useState("model");
  const [selectedModel, setSelectedModel] = useState("Select");

  useEffect(() => {
    const query = decodeURIComponent(location.search.replace(/^\?/, "").replace(/\+/g, " "));
    if (query === "algorithmic bias") setActiveTab("alg");
    else if (query === "data fairness") setActiveTab("data");
    else setActiveTab("model");
  }, [location.search]);

  const columns = [
    { title: "Metrics", dataIndex: "Feature", key: "Feature" },
    { title: "Metric Score", dataIndex: "Score", key: "Score" },
  ];

  return (
    <Card>
      <Space direction="vertical" style={{ width: "100%" }} size={16}>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Model Name</Text>
          <Select
            style={{ width: 280 }}
            value={selectedModel}
            onChange={setSelectedModel}
            options={[
              { value: "Select", label: "Select" },
              { value: "EmployeeSatisfaction_RF_v1", label: "EmployeeSatisfaction_RF_v1" },
              { value: "SocialMediaData_DT_v2", label: "SocialMediaData_DT_v2" },
              { value: "LoanDisbursement_RF_v12", label: "LoanDisbursement_RF_v12" },
              { value: "AirlinePassenger_DT_v1.5", label: "AirlinePassenger_DT_v1.5" },
            ]}
          />
        </div>

        <Tabs
          activeKey={activeTab}
          onChange={setActiveTab}
          items={[
            {
              key: "model",
              label: "Model Fairness",
              children: (
                <Table
                  rowKey="Feature"
                  title={() => <Text strong>Model Fairness Metrics</Text>}
                  columns={columns}
                  dataSource={tableData}
                  pagination={false}
                />
              ),
            },
            {
              key: "data",
              label: "Data Fairness",
              children: (
                <Table
                  rowKey="Feature"
                  title={() => <Text strong>Data Fairness Metrics</Text>}
                  columns={columns}
                  dataSource={tableData1}
                  pagination={false}
                />
              ),
            },
            {
              key: "alg",
              label: "Algorithmic Bias Detection",
              children: (
                <Table
                  rowKey="Feature"
                  title={() => <Text strong>Algorithm Bias Detection Metrics</Text>}
                  columns={columns}
                  dataSource={tableData2}
                  pagination={false}
                />
              ),
            },
          ]}
        />
      </Space>
    </Card>
  );
}
