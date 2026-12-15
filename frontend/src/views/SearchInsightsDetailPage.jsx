import React, { useEffect, useState } from "react";
import { Card, Empty, Space, Typography } from "antd";
import { useSearchParams } from "@/utils/navigation";

const { Text } = Typography;

export function SearchInsightsDetailPage() {
  const [searchParams] = useSearchParams();
  const index = searchParams.get("index");
  const [item, setItem] = useState(null);

  useEffect(() => {
    try {
      const stored = localStorage.getItem("answers");
      if (stored && index !== null) {
        setItem(JSON.parse(stored)[index] || null);
      }
    } catch {
      setItem(null);
    }
  }, [index]);

  return (
    <Card title="Search Insight Details">
      {!item ? (
        <Empty description="No insight details available." />
      ) : (
        <Space direction="vertical" style={{ width: "100%" }} size={12}>
          <div>
            <Text strong>Pdf: </Text>
            <Text>{item?.file_path_given?.split("/").pop()}</Text>
          </div>
          <div>
            <Text strong>Page No.: </Text>
            <Text>{item?.page_number}</Text>
          </div>
          <div>
            <Text strong>Content:</Text>
            <div style={{ whiteSpace: "pre-wrap", marginTop: 6 }}>{item?.relevant_text}</div>
          </div>
          {Array.isArray(item.encoded_images) && item.encoded_images.length > 0 && (
            <div>
              <Text strong>Images:</Text>
              <Space wrap style={{ marginTop: 8 }}>
                {item.encoded_images.map((img, idx) => (
                  <img
                    key={idx}
                    src={`data:image/jpeg;base64,${img}`}
                    alt={`Image ${idx}`}
                    style={{ maxWidth: 420, borderRadius: 8, border: "1px solid var(--kortex-border)" }}
                  />
                ))}
              </Space>
            </div>
          )}
        </Space>
      )}
    </Card>
  );
}
