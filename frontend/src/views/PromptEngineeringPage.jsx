import { useEffect, useState } from "react";
import { useNavigate } from "@/utils/navigation";
import axios from "axios";
import {
  Button,
  Card,
  Input,
  Space,
  Table,
  Tooltip,
  Typography,
  message,
} from "antd";
import {
  DownloadOutlined,
  EditOutlined,
  PlusOutlined,
  ReloadOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { StatusTag } from "../components/atoms/StatusTag";
import { useTabPermission } from "../utils/permissions";
import { getPrompts, promptStore } from "../api/apiService";
import { API_ENDPOINTS } from "../api/endpoints";

const { Text } = Typography;
const { TextArea } = Input;

const INITIAL_DATA = [
  {
    prompt_template_name: "Market Analyst Template",
    prompt:
      "You are a **Market Analyst**,  with expertise in **consumer behavior**. I need you to **create a market analysis report**. The result should be presented as ** detailed report**. Include **an overview of market trends, consumer preferences, and a competitive analysis**. Ensure to **use recent data and provide actionable insights**. Avoid **using outdated information and making unsubstantiated claims**. Approach this from **an expert perspective in market analysis**. The objective is to **identify key trends and opportunities in the eco-friendly products market**. This is intended for **business executives planning to enter the eco-friendly product market**. You have the following information to work with: **the analysis should cover the last five years and focus on budget-friendly insights**. Consider the following constraints or guidelines: **the analysis should cover the last five years and focus on budget-friendly insights**.",
    status: "Save as Draft",
    created_on: "13-02-2024 21:03:18",
    user_adm: "Karthik",
  },
  {
    prompt_template_name: "Chef Template",
    prompt: " I have prompt examaple Chef Template",
    status: "Approved",
    created_on: "13-02-2024 21:03:18",
    user_adm: "Ankit",
  },
  {
    prompt_template_name: "ChatBot Template",
    prompt: " I have prompt examaple ChatBot Template",
    status: "Send For Approval",
    created_on: "13-02-2024 21:03:18",
    user_adm: "Anirban",
  },
  {
    prompt_template_name: "Developer Template",
    prompt: " I have prompt examaple Developer Template",
    status: "Save as Draft",
    created_on: "13-02-2024 21:03:18",
    user_adm: "Anirban",
  },
  {
    prompt_template_name: "HR Processing Template",
    prompt: " I have prompt examaple HR Processing Template",
    status: "Save as Draft",
    created_on: "13-02-2024 21:03:18",
    user_adm: "Saurabh",
  },
];

export default function PromptEngineeringPage({ user_id }) {
  const navigate = useNavigate();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(3, user_id);

  const [promptData, setPromptData] = useState([]);
  const [displayed, setDisplayed] = useState("");
  const [templateName, setTemplateName] = useState("");
  const [expandedRowKey, setExpandedRowKey] = useState(null);
  const [isLoading, setIsLoading] = useState(false);
  const [downloadingKeys, setDownloadingKeys] = useState({});
  const [sendingApproval, setSendingApproval] = useState(false);

  const getRowKey = (record) =>
    `${record.prompt_template_name ?? ""}::${record.user_id ?? ""}::${record.created_on ?? ""}`;

  const currentUserId =
    typeof window !== "undefined" ? localStorage.getItem("userid") : null;

  const loadData = () => {
    const payload = {
      user_id: currentUserId ? parseInt(currentUserId, 10) : null,
    };
    setIsLoading(true);
    getPrompts(payload)
      .then((res) => {
        setPromptData(Array.isArray(res.data?.message) ? res.data.message : INITIAL_DATA);
      })
      .catch((e) => {
        message.error(
          String(e?.message || "").includes("403")
            ? "No enough permissions for user!"
            : e?.message || "Failed to fetch prompt templates"
        );
      })
      .finally(() => setIsLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const sendForApproval = () => {
    const payload = {
      template_name: templateName,
      prompt: displayed,
      user_id: currentUserId ? parseInt(currentUserId, 10) : null,
      status: "Ask for approval",
    };
    setSendingApproval(true);
    promptStore(payload)
      .then(() => {
        message.success("Sent for approval successfully!");
        loadData();
      })
      .catch((e) => {
        message.error(`Error Occured, prompt not Created: ${e?.message || e}`);
      })
      .finally(() => setSendingApproval(false));
  };

  const editTemplate = (selectedTemplateName, status) => {
    const qs = new URLSearchParams({ template: selectedTemplateName });
    if (status) qs.set("status", status);
    navigate(`/create-template?${qs.toString()}`);
  };

  const downloadTemplate = async (rowKey, selectedName, promptOwnerId, promptUserAdm) => {
    const payload = {
      template_name: selectedName,
      user_id: currentUserId ? parseInt(currentUserId, 10) : null,
      prompt_owner_id: promptOwnerId,
      user_adm: promptUserAdm,
    };
    setDownloadingKeys((prev) => ({ ...prev, [rowKey]: true }));
    try {
      const response = await axios.post(API_ENDPOINTS.DOWNLOAD_PROMPT, payload, {
        responseType: "blob",
      });
      const blob = new Blob([response.data], { type: "text/plain" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${selectedName}.txt`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(url);
    } catch (error) {
      message.error(`Error occurred: ${error?.message || error}`);
    } finally {
      setDownloadingKeys((prev) => {
        const next = { ...prev };
        delete next[rowKey];
        return next;
      });
    }
  };

  const heroTabs = [];
  if (hasPage("prompt engineering")) {
    heroTabs.push({ key: "prompt-engineering", label: "Prompt Engineering" });
  }
  if (hasPage("create template")) {
    heroTabs.push({ key: "create-template", label: "Create Template" });
  }

  const handleTabChange = (key) => {
    if (key === "create-template") {
      navigate("/create-template");
    }
  };

  const columns = [
    {
      title: "S.No",
      key: "sno",
      width: 72,
      render: (_, __, idx) => idx + 1,
    },
    {
      title: "Prompt Template Name",
      dataIndex: "prompt_template_name",
      key: "prompt_template_name",
      render: (name, record) => {
        const rowKey = getRowKey(record);
        const isExpanded = expandedRowKey === rowKey;
        return (
          <Button
            type="link"
            style={{ padding: 0, fontWeight: 600 }}
            onClick={() => {
              if (isExpanded) {
                setExpandedRowKey(null);
                setTemplateName("");
                setDisplayed("");
              } else {
                setExpandedRowKey(rowKey);
                setTemplateName(name);
                setDisplayed(record.prompt || "");
              }
            }}
          >
            {name}
          </Button>
        );
      },
    },
    {
      title: "Status",
      dataIndex: "status",
      key: "status",
      render: (status, record) => {
        const displayLabel = status === "Ask for approval" ? "Pending Approval" : status;
        const tag = <StatusTag status={displayLabel} />;
        if (status === "Rejected" && record.rejection_reason) {
          return (
            <Tooltip title={`Reason: ${record.rejection_reason}`}>
              <span>{tag}</span>
            </Tooltip>
          );
        }
        return tag;
      },
    },
    {
      title: "Approval By",
      dataIndex: "username_adm",
      key: "username_adm",
      render: (v, record) => v || record.user_adm || "-",
    },
    {
      title: "Created On",
      dataIndex: "created_on",
      key: "created_on",
    },
    {
      title: "Action",
      key: "action",
      width: 210,
      render: (_, record) => {
        const rowKey = getRowKey(record);
        const isDownloading = Boolean(downloadingKeys[rowKey]);
        return (
          <Space>
            <Tooltip title="Download Prompt">
              <Button
                size="small"
                icon={<DownloadOutlined />}
                loading={isDownloading}
                onClick={() =>
                  downloadTemplate(
                    rowKey,
                    record.prompt_template_name,
                    record.user_id,
                    record.user_adm
                  )
                }
              >
                Download
              </Button>
            </Tooltip>
            <Tooltip title="Edit Template">
              <Button
                size="small"
                type="primary"
                ghost
                icon={<EditOutlined />}
                onClick={() => editTemplate(record.prompt_template_name, record.status)}
              >
                Edit
              </Button>
            </Tooltip>
          </Space>
        );
      },
    },
  ];

  return (
    <div>
      <PageHeroBanner
        title="Prompt Engineering"
        subtitle="Manage reusable prompt templates, approvals, and governance"
        tabs={heroTabs}
        activeKey="prompt-engineering"
        onTabChange={handleTabChange}
      />

      {isALoading ? (
        <LoadingSpinner tip="Loading permissions..." />
      ) : tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card
            title="Prompt Templates"
            extra={
              <Space>
                <Button icon={<ReloadOutlined />} onClick={loadData} loading={isLoading}>
                  Refresh
                </Button>
                {hasPage("create template") && (
                  <Button
                    type="primary"
                    icon={<PlusOutlined />}
                    onClick={() => navigate("/create-template")}
                  >
                    Create Template
                  </Button>
                )}
              </Space>
            }
          >
            <Table
              rowKey={getRowKey}
              columns={columns}
              dataSource={promptData}
              loading={isLoading}
              pagination={{ pageSize: 10, showSizeChanger: true }}
              expandable={{
                expandedRowKeys: expandedRowKey ? [expandedRowKey] : [],
                showExpandColumn: false,
                expandedRowRender: (record) => (
                  <Card
                    size="small"
                    title={`Prompt Preview: ${record.prompt_template_name}`}
                    extra={
                      <Space>
                        <Button
                          size="small"
                          type="primary"
                          icon={<SendOutlined />}
                          loading={sendingApproval}
                          onClick={sendForApproval}
                        >
                          Send for Approval
                        </Button>
                        <Button
                          size="small"
                          onClick={() => {
                            setExpandedRowKey(null);
                            setDisplayed("");
                            setTemplateName("");
                          }}
                        >
                          Close
                        </Button>
                      </Space>
                    }
                  >
                    <TextArea value={displayed || record.prompt || ""} readOnly rows={6} />
                  </Card>
                ),
              }}
            />
          </Card>
        </Space>
      )}
    </div>
  );
}
