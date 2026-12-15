import { useEffect, useState } from "react";
import { Card, Table, message } from "antd";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { versionTable } from "../api/apiService";

export default function ExperimentLogPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    versionTable()
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        message.error(err?.message || "Failed to load experiment logs");
      })
      .finally(() => setLoading(false));
  }, []);

  const columns = [
    {
      title: "Sl No.",
      key: "slno",
      width: 75,
      render: (_, __, idx) => idx + 1,
    },
    {
      title: "Model Name",
      key: "model",
      render: (_, row) => row?.[0] ?? "-",
    },
    {
      title: "Dataset",
      key: "dataset",
      render: (_, row) => row?.[4] ?? "-",
    },
    {
      title: "Optimizer Technique",
      key: "optimizer",
      render: (_, row) => row?.[7] ?? "-",
    },
    {
      title: "Epochs",
      key: "epochs",
      render: (_, row) => row?.[5] ?? "-",
    },
    {
      title: "Learning Rate",
      key: "lr",
      render: (_, row) => row?.[6] ?? "-",
    },
    {
      title: "Batch Size",
      key: "batchSize",
      render: (_, row) => row?.[1] ?? "-",
    },
  ];

  return (
    <div>
      <PageHeroBanner
        title="Experiment Log"
        subtitle="Track optimization hyperparameters, datasets, and training runs"
      />
      <Card title="Experiment Runs">
        <Table
          rowKey={(_, idx) => idx}
          columns={columns}
          dataSource={rows}
          loading={loading}
          scroll={{ x: "max-content" }}
        />
      </Card>
    </div>
  );
}
