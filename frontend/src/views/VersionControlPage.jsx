import { useEffect, useState } from "react";
import { Card, Table, message } from "antd";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { versionTable } from "../api/apiService";

export default function VersionControlPage() {
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    setLoading(true);
    versionTable()
      .then((res) => {
        setRows(Array.isArray(res.data) ? res.data : []);
      })
      .catch((err) => {
        message.error(err?.message || "Failed to load model versions");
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
      title: "Created By",
      key: "createdBy",
      render: (_, row) => row?.[2] ?? "-",
    },
    {
      title: "Created On",
      key: "createdOn",
      render: (_, row) => row?.[3] ?? "-",
    },
  ];

  return (
    <div>
      <PageHeroBanner
        title="Version Control"
        subtitle="Audit registered model artifacts, authors, and creation timestamps"
      />
      <Card title="Model Version History">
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
