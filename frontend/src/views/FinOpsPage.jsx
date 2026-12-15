import { useState } from "react";
import { Button, Space } from "antd";
import { LineChartOutlined } from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { FinOpsModelTable } from "../components/organisms/FinOpsModelTable";
import { FinOpsMLForecast } from "../components/organisms/FinOpsMLForecast";
import { useTabPermission } from "../utils/permissions";

export default function FinOpsPage({ user_id }) {
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(9, user_id);

  const [selectedModels, setSelectedModels] = useState([]);
  const [showGraph, setShowGraph] = useState(false);

  const handleAnalyseTrend = () => {
    if (!selectedModels.length) return;
    setShowGraph(true);
  };

  if (isALoading) {
    return <LoadingSpinner tip="Loading permissions..." />;
  }

  return (
    <div>
      <PageHeroBanner
        title="FinOps & Spend Governance"
        subtitle="Track AI model consumption costs in INR and compare multi-month ML spend forecasts"
      />

      {!hasPage("finops") || tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <FinOpsModelTable
            selectedModels={selectedModels}
            onSelectionChange={(names) => {
              setSelectedModels(names);
              setShowGraph(false);
            }}
            maxSelection={3}
            headerActions={
              <Button
                type="primary"
                icon={<LineChartOutlined />}
                disabled={!selectedModels.length}
                onClick={handleAnalyseTrend}
              >
                Analyse Trend
              </Button>
            }
          />

          {showGraph && <FinOpsMLForecast selectedModels={selectedModels} />}
        </Space>
      )}
    </div>
  );
}
