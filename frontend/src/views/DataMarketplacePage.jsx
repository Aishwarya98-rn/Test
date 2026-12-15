import { useState } from "react";
import { Button, Card, Select, Space, Typography } from "antd";
import { ExportOutlined, ReloadOutlined } from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";

const { Text } = Typography;

const MARKETPLACE_LINKS = [
  {
    value: "0",
    label: "Datarade | Find the right data, effortlessly.",
    url: "https://datarade.ai/users/sign-in",
  },
  {
    value: "1",
    label: "SAP India: Business Software Solutions",
    url: "https://account.sap.com/core/login-native",
  },
  {
    value: "2",
    label: "Data Marketplace - AWS Data Exchange - AWS (amazon.com)",
    url: "https://aws.amazon.com/marketplace/",
  },
  {
    value: "3",
    label: "Databricks Marketplace | Databricks",
    url: "https://marketplace.databricks.com/",
  },
  {
    value: "4",
    label: "Google Cloud Marketplace Solutions | Google Cloud",
    url: "https://console.cloud.google.com/marketplace",
  },
  {
    value: "5",
    label: "Data | Bloomberg Professional Services",
    url: "https://www.bloomberg.com/professional/",
  },
  {
    value: "6",
    label: "Marketing Cloud | Oracle",
    url: "https://www.oracle.com/in/cx/marketing/",
  },
  {
    value: "7",
    label: "Snowflake Marketplace | Snowflake Data Cloud",
    url: "https://app.snowflake.com/marketplace/data-products?sortBy=popular",
  },
];

export default function DataMarketplacePage() {
  const [selectedLink, setSelectedLink] = useState("Select");

  const handleOpen = () => {
    const match = MARKETPLACE_LINKS.find((item) => item.value === selectedLink);
    if (match) {
      window.open(match.url, "_blank");
    }
  };

  return (
    <div>
      <PageHeroBanner
        title="Data Management"
        subtitle="Connect to enterprise third-party data marketplaces"
      />

      <Card
        title="Source Data"
        extra={
          <Button
            icon={<ReloadOutlined />}
            onClick={() => setSelectedLink("Select")}
          >
            Reset
          </Button>
        }
      >
        <Space wrap size="middle" align="center">
          <Text strong>Connect to Data Marketplace</Text>
          <Select
            style={{ width: 380, maxWidth: "100%" }}
            value={selectedLink}
            onChange={setSelectedLink}
            options={[
              { value: "Select", label: "Select" },
              ...MARKETPLACE_LINKS.map((item) => ({
                value: item.value,
                label: item.label,
              })),
            ]}
          />
          <Button
            type="primary"
            icon={<ExportOutlined />}
            disabled={selectedLink === "Select"}
            onClick={handleOpen}
          >
            Submit
          </Button>
        </Space>
      </Card>
    </div>
  );
}
