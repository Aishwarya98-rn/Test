import React, { useEffect, useState } from "react";
import { Alert, Avatar, Button, Card, Space, Typography } from "antd";
import { UserOutlined, FilePdfOutlined } from "@ant-design/icons";
import { useKortexTheme } from "@/theme/ThemeContext";

const { Text } = Typography;

export function UserQueryBubble({ text }) {
  return (
    <div style={{ display: "flex", justifyContent: "flex-end", alignItems: "flex-start", gap: 10 }}>
      <div
        style={{
          maxWidth: "75%",
          padding: "10px 14px",
          borderRadius: "14px 14px 4px 14px",
          background: "linear-gradient(135deg, #00338D 0%, #1E49E2 100%)",
          color: "#FFFFFF",
          fontSize: 13.5,
          lineHeight: 1.55,
          boxShadow: "0 4px 12px rgba(0, 51, 141, 0.2)",
          wordBreak: "break-word",
          whiteSpace: "pre-wrap",
        }}
      >
        {text}
      </div>
      <Avatar icon={<UserOutlined />} style={{ backgroundColor: "#00338D", flexShrink: 0 }} />
    </div>
  );
}

export function BotReplyBubble({
  text = "",
  illustrations = [],
  suggestions = [],
  onSelectSuggestion,
  onDownloadPdf,
 pdfRequested = false,
 tokenLimitReached = false,
 pdfDownloading = false,
 animate = true,
}) {
  const { isDark } = useKortexTheme();
  const [displayedText, setDisplayedText] = useState(animate ? "" : text);

  useEffect(() => {
    if (!animate) {
      setDisplayedText(text);
      return undefined;
    }
    let cancelled = false;
    setDisplayedText("");
    let i = 0;
    const step = () => {
      if (cancelled) return;
      if (i < text.length) {
        i += Math.max(1, Math.ceil(text.length / 80));
        setDisplayedText(text.slice(0, i));
        setTimeout(step, 12);
      } else {
        setDisplayedText(text);
      }
    };
    step();
    return () => {
      cancelled = true;
    };
  }, [text, animate]);

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
      <div style={{ display: "flex", justifyContent: "flex-start", alignItems: "flex-start", gap: 10 }}>
        <img src="/bot-img.svg" alt="Kortex Assistant" width={36} height={36} style={{ flexShrink: 0 }} />
        <div
          style={{
            maxWidth: "78%",
            padding: "10px 14px",
            borderRadius: "14px 14px 14px 4px",
            background: isDark ? "#152647" : "#ECF6FA",
            color: isDark ? "#F1F5F9" : "#1E293B",
            border: `1px solid ${isDark ? "#264070" : "#B6DCEB"}`,
            fontSize: 13.5,
            lineHeight: 1.6,
            wordBreak: "break-word",
            whiteSpace: "pre-wrap",
          }}
        >
          {displayedText}
        </div>
      </div>

      
 {tokenLimitReached && (
 <Alert
  type="warning"
  showIcon
  message="Insufficient tokens to generate the complete response. Please increase Max tokens and try again."
  style={{
   marginLeft: 46,
   maxWidth: 680,
   borderRadius: 8
  }}
 />
)}

 {pdfRequested && (
  <div style={{ marginLeft: 46 }}>
   <Button
    type="default"
    icon={<FilePdfOutlined />}
    loading={pdfDownloading}
    onClick={onDownloadPdf}
   >
    {pdfDownloading ? "Preparing PDF..." : "Download PDF"}
   </Button>
  </div>
 )}

 {Array.isArray(illustrations) && illustrations.length > 0 && (
        <div style={{ marginLeft: 46, display: "flex", flexWrap: "wrap", gap: 12 }}>
          {illustrations.map((illustration, idx) => (
            <Card
              key={illustration.filename || idx}
              size="small"
              style={{ maxWidth: 320 }}
              cover={
                <a href={illustration.image_url} target="_blank" rel="noopener noreferrer">
                  <img
                    src={illustration.image_url}
                    alt={illustration.heading || "Illustration"}
                    style={{ width: "100%", maxHeight: 240, objectFit: "contain", padding: 8 }}
                    loading="lazy"
                  />
                </a>
              }
            >
              <Text strong style={{ display: "block", fontSize: 13 }}>
                {illustration.heading}
              </Text>
              <Text type="secondary" style={{ fontSize: 11 }}>
                Illustration {illustration.illustration_number}
                {illustration.book_pages ? ` | Book page ${illustration.book_pages}` : ""}
              </Text>
            </Card>
          ))}
        </div>
      )}

      {Array.isArray(suggestions) && suggestions.length > 0 && (
        <Card
          size="small"
          style={{ marginLeft: 46, maxWidth: 680 }}
          title={
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <Text strong style={{ fontSize: 12 }}>Explore further</Text>
              <Text type="secondary" style={{ fontSize: 11 }}>Click to use</Text>
            </div>
          }
        >
          <Space direction="vertical" style={{ width: "100%" }} size={6}>
            {suggestions.map((suggestion, idx) => (
              <Button
                key={idx}
                block
                type="default"
                style={{
                  textAlign: "left",
                  height: "auto",
                  whiteSpace: "normal",
                  justifyContent: "flex-start",
                  padding: "6px 12px",
                  fontSize: 12.5,
                }}
                onClick={() => onSelectSuggestion?.(suggestion)}
              >
                ↗ {suggestion}
              </Button>
            ))}
          </Space>
        </Card>
      )}
    </div>
  );
}
