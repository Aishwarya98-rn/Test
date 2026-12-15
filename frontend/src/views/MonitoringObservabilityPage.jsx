import React, { useEffect, useState } from "react";
import { useLocation } from "@/utils/navigation";
import { useTabPermission } from "@/utils/permissions";
import { LoadingSpinner } from "@/components/atoms/LoadingSpinner";
import { NoPermissionsState } from "@/components/atoms/NoPermissionsState";
import { PageHeroBanner } from "@/components/molecules/PageHeroBanner";
import { MetricDashboardCharts } from "@/components/organisms/MetricDashboardCharts";
import { DriftAnalyzer } from "@/components/organisms/DriftAnalyzer";

export function MonitoringObservabilityPage({ user_id }) {
  const location = useLocation();
  const { hasPage, isLoading: permLoading } = useTabPermission(1, user_id);
  const [activeSubTab, setActiveSubTab] = useState("dashboard");

  useEffect(() => {
    const query = decodeURIComponent(location.search.replace(/^\?/, "").replace(/\+/g, " "));
    if (query === "Drift") {
      setActiveSubTab("drift");
    } else {
      setActiveSubTab("dashboard");
    }
  }, [location.search]);

  if (permLoading) return <LoadingSpinner />;

  const tabs = [
    { key: "metrics", label: "Model Metrics", path: "/model-marketplace", allowed: hasPage("model metric") },
    { key: "comparison", label: "Model Comparison", path: "/model-comparison", allowed: hasPage("model comparison") },
    { key: "dashboard", label: "Metric Dashboard", allowed: hasPage("metric dashboard") },
    { key: "drift", label: "Drift", allowed: hasPage("drift") },
  ];

  const handleTabChange = (key, tabObj) => {
    if (tabObj.path) {
      window.location.assign(tabObj.path);
      return;
    }
    setActiveSubTab(key);
  };

  return (
    <div>
      <PageHeroBanner
        title="Model Management & Observability"
        subtitle="Track reference vs current evaluation metrics and inspect fine-tuned drift comparisons"
        backgroundImage="/datamonitoring.png"
        variant="monitoring"
        tabs={tabs}
        activeKey={activeSubTab}
        onTabChange={handleTabChange}
      />

      {activeSubTab === "drift" ? (
        hasPage("drift") ? <DriftAnalyzer /> : <NoPermissionsState />
      ) : hasPage("metric dashboard") ? (
        <MetricDashboardCharts />
      ) : (
        <NoPermissionsState />
      )}
    </div>
  );
}
