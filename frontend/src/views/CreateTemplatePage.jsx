import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "@/utils/navigation";
import {
  Alert,
  Button,
  Card,
  Col,
  Divider,
  Input,
  Row,
  Space,
  Tag,
  Typography,
  message,
} from "antd";
import {
  CheckOutlined,
  ReloadOutlined,
  SaveOutlined,
  SendOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { FormFieldLabel } from "../components/molecules/FormFieldLabel";
import { ApprovalModal } from "../components/organisms/ApprovalModal";
import { useTabPermission } from "../utils/permissions";
import { editPrompt, promptGenerator, promptStore } from "../api/apiService";

const { Title } = Typography;
const { TextArea } = Input;

const FORM_INITIAL_DATA = {
  role: "",
  command: "",
  topic: "",
  output_format: "",
  content: "",
  include: "",
  exclude: "",
  perspective: "",
  goal: "",
  target_audience: "",
  input: null,
  parameter: "",
};

const FIELD_TOOLTIPS = {
  role: 'The function or position assigned to the model in the prompt, such as "act as a teacher" or "simulate a conversation".\nExample: Act as an environmental policy analyst evaluating renewable energy initiatives.',
  command:
    "A specific instruction given to the model, directing it to perform a particular action or generate a certain type of output.\nExample: Summarize the benefits of solar energy for residential use.",
  topic:
    "The subject matter or theme that the prompt addresses, guiding the model's focus for generating relevant content.\nExample: The transition to renewable energy sources in urban areas.",
  perspective:
    'The viewpoint or angle from which the model is instructed to respond, influencing tone and style, such as "from a historical perspective.\nExample: Discuss the topic from the perspective of a city planner advocating for sustainable development."',
  goal: "The intended outcome or objective of the prompt, such as generating informative content or creating a persuasive argument.\nExample: Inform policymakers about the advantages of investing in wind energy infrastructure.",
  target_audience:
    "The specific group of individuals for whom the content is intended, which can shape language, complexity, and style.\nExample: Write for local government officials and community leaders.",
  output_format:
    "The desired structure or presentation of the model's response, such as a list, essay, or dialogue.\nExample: Present the information in a structured report format with headings.",
  content:
    "The actual material or information that the model is expected to include in its response, which can vary widely based on the prompt.\nExample: Include data on the cost savings of solar panels over a 20-year period.",
  include:
    "Specific elements or details that must be present in the model's output to meet the requirements of the prompt.\nExample: Mention specific incentives available for homeowners who install renewable energy systems.",
  exclude:
    "Elements or information that should not appear in the model's response, ensuring clarity and focus.\nExample: Avoid overly technical details that may not be relevant to policymakers.",
  input:
    'The data or information provided to the model in the prompt, which serves as the basis for generating a response.\nExample: Use the following data: "In 2023, wind energy accounted for 30% of the total energy generation in the region.',
  parameter:
    "Constraints or specifications that guide the model's processing of the prompt, such as word limits or stylistic guidelines.\nExample: Limit the response to 500 words to ensure clarity and conciseness.",
};

export default function CreateTemplatePage({ setUpdateNotification, user_id }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const templateParam = searchParams.get("template");
  const statusParam = searchParams.get("status") || "";

  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(3, user_id);

  const [prompt, setPrompt] = useState("");
  const [generateError, setGenerateError] = useState("");
  const [buttonClicked, setButtonClicked] = useState(null);
  const [originalStatus, setOriginalStatus] = useState(statusParam);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [isDisabled, setIsDisabled] = useState(false);
  const [templateName, setTemplateName] = useState("");
  const [formData, setFormData] = useState(FORM_INITIAL_DATA);
  const [openApprove, setOpenApprove] = useState(false);

  const isApprovedTemplate =
    String(originalStatus || "").trim().toLowerCase() === "approved";

  const loadTemplateData = (name) => {
    const payload = {
      user_id: localStorage.getItem("userid")
        ? parseInt(localStorage.getItem("userid"), 10)
        : null,
      template_name: name,
    };
    editPrompt(payload)
      .then((res) => {
        if (res.data?.fields) {
          setFormData({ ...FORM_INITIAL_DATA, ...res.data.fields });
        }
        if (res.data?.status) {
          setOriginalStatus(res.data.status);
        }
        setPrompt(res.data?.prompt || "");
        setGenerateError("");
      })
      .catch(() => {
        message.error("Error Occured,getting edit prompt data");
      });
  };

  useEffect(() => {
    if (statusParam) {
      setOriginalStatus(statusParam);
    }
  }, [statusParam]);

  useEffect(() => {
    if (templateParam) {
      setTemplateName(templateParam);
      loadTemplateData(templateParam);
    }
  }, [templateParam]);

  const handleFieldChange = (name, value) => {
    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };

  const handleReset = () => {
    setFormData(FORM_INITIAL_DATA);
    setTemplateName("");
    setPrompt("");
    setGenerateError("");
    setIsDisabled(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!templateName.trim()) {
      message.warning("Please enter a Template Name.");
      return;
    }
    const resolvedUserId = localStorage.getItem("userid")
      ? parseInt(localStorage.getItem("userid"), 10)
      : null;
    const payload = {
      template_name: templateName,
      fields: formData,
      user_id: resolvedUserId,
    };
    setLoading(true);
    setGenerateError("");
    try {
      const res = await promptGenerator(payload);
      const generatedPrompt = res.data?.prompt ?? res.data?.message ?? "";
      if (!String(generatedPrompt).trim()) {
        const emptyErr =
          res.data?.error ||
          "Prompt generator returned an empty output. Please verify your template fields and try again.";
        setGenerateError(emptyErr);
        message.error(emptyErr);
        return;
      }

      setPrompt(generatedPrompt);
      setIsDisabled(true);

      if (isApprovedTemplate) {
        try {
          await promptStore({
            template_name: templateName,
            prompt: generatedPrompt,
            user_id: resolvedUserId,
            fields: formData,
            token: localStorage.getItem("token"),
            status: "Save as Draft",
          });
          setOriginalStatus("Save as Draft");
          setButtonClicked("Save as Draft");
          message.info(
            "Approved prompt was modified — approval has been reset. Please send the updated template for approval."
          );
          setOpenApprove(true);
        } catch (resetErr) {
          message.warning(
            `Prompt generated, but failed to reset prior approval automatically: ${
              resetErr?.message || resetErr
            }. Use Save As Draft or Send for Approval below.`
          );
          setOpenApprove(true);
        }
      } else {
        message.success("Prompt generated successfully!");
      }
    } catch (err) {
      const errMsg =
        err?.response?.data?.error ||
        err?.response?.data?.detail ||
        err?.message ||
        "Failed to generate prompt";
      setGenerateError(errMsg);
      message.error(`Failed to generate prompt: ${errMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSaveDraft = () => {
    if (!templateName.trim()) {
      message.warning("Template Name is required.");
      return;
    }
    const payload = {
      template_name: templateName,
      prompt,
      user_id: localStorage.getItem("userid")
        ? parseInt(localStorage.getItem("userid"), 10)
        : null,
      fields: formData,
      token: localStorage.getItem("token"),
      status: "Save as Draft",
    };
    setSaving(true);
    promptStore(payload)
      .then(() => {
        message.success(
          isApprovedTemplate
            ? "Template saved as draft and approval status reset."
            : "Template saved as draft!"
        );
        setOriginalStatus("Save as Draft");
        setButtonClicked("Save as Draft");
      })
      .catch((err) => {
        message.error(`Error Occured, prompt not saved: ${err?.message || err}`);
      })
      .finally(() => setSaving(false));
  };

  const heroTabs = [];
  if (hasPage("prompt engineering")) {
    heroTabs.push({ key: "prompt-engineering", label: "Prompt Engineering" });
  }
  if (hasPage("create template")) {
    heroTabs.push({ key: "create-template", label: "Create Template" });
  }

  return (
    <div>
      <PageHeroBanner
        title="Create Prompt Template"
        subtitle="Build structured AI prompts with Task, Context, Instructions, and Parameters"
        tabs={heroTabs}
        activeKey="create-template"
        onTabChange={(key) => {
          if (key === "prompt-engineering") navigate("/prompt-engineering");
        }}
      />

      {isALoading ? (
        <LoadingSpinner tip="Loading permissions..." />
      ) : tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          {templateParam && originalStatus && (
            <Alert
              type={isApprovedTemplate ? "warning" : "info"}
              showIcon
              message={
                <Space>
                  <span>Editing template &ldquo;{templateParam}&rdquo;</span>
                  <Tag color={isApprovedTemplate ? "green" : "blue"}>
                    {originalStatus === "Ask for approval" ? "Pending Approval" : originalStatus}
                  </Tag>
                </Space>
              }
              description={
                isApprovedTemplate
                  ? "This prompt is currently Approved. Submitting modifications will invalidate the existing approval and send the updated version through the approval workflow again."
                  : undefined
              }
            />
          )}

          <Card
            title="Template Configuration"
            extra={
              <Space>
                {isDisabled && (
                  <Button onClick={() => setIsDisabled(false)}>
                    Edit Fields
                  </Button>
                )}
                <Button icon={<ReloadOutlined />} onClick={handleReset}>
                  Reset
                </Button>
              </Space>
            }
          >
            <form onSubmit={handleSubmit} id="template-form">
              <Row gutter={[16, 16]} align="middle" style={{ marginBottom: 20 }}>
                <Col xs={24} md={6}>
                  <FormFieldLabel label="Template Name" required />
                </Col>
                <Col xs={24} md={10}>
                  <Input
                    required
                    disabled={isDisabled}
                    value={templateName}
                    onChange={(e) => setTemplateName(e.target.value)}
                    placeholder="Enter template name"
                  />
                </Col>
              </Row>

              <Row gutter={24}>
                <Col xs={24} lg={12}>
                  <Title level={5} style={{ marginTop: 0 }}>
                    Task
                  </Title>
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    {[
                      { key: "role", label: "Role" },
                      { key: "command", label: "Command" },
                      { key: "topic", label: "Topic" },
                    ].map((item) => (
                      <div key={item.key}>
                        <FormFieldLabel label={item.label} tooltip={FIELD_TOOLTIPS[item.key]} />
                        <TextArea
                          rows={2}
                          disabled={isDisabled}
                          value={formData[item.key] || ""}
                          onChange={(e) => handleFieldChange(item.key, e.target.value)}
                        />
                      </div>
                    ))}
                  </Space>

                  <Divider />

                  <Title level={5}>Context</Title>
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    {[
                      { key: "perspective", label: "Perspective" },
                      { key: "goal", label: "Goal" },
                      { key: "target_audience", label: "Target Audience" },
                    ].map((item) => (
                      <div key={item.key}>
                        <FormFieldLabel label={item.label} tooltip={FIELD_TOOLTIPS[item.key]} />
                        <TextArea
                          rows={2}
                          disabled={isDisabled}
                          value={formData[item.key] || ""}
                          onChange={(e) => handleFieldChange(item.key, e.target.value)}
                        />
                      </div>
                    ))}
                  </Space>
                </Col>

                <Col xs={24} lg={12}>
                  <Title level={5} style={{ marginTop: 0 }}>
                    Instructions
                  </Title>
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    {[
                      { key: "output_format", label: "Output Format" },
                      { key: "content", label: "Content" },
                      { key: "include", label: "Include" },
                      { key: "exclude", label: "Exclude" },
                    ].map((item) => (
                      <div key={item.key}>
                        <FormFieldLabel label={item.label} tooltip={FIELD_TOOLTIPS[item.key]} />
                        <TextArea
                          rows={2}
                          disabled={isDisabled}
                          value={formData[item.key] || ""}
                          onChange={(e) => handleFieldChange(item.key, e.target.value)}
                        />
                      </div>
                    ))}
                  </Space>

                  <Divider />

                  <Title level={5}>Input & Parameters</Title>
                  <Space direction="vertical" size="middle" style={{ width: "100%" }}>
                    {[
                      { key: "input", label: "Input" },
                      { key: "parameter", label: "Parameters" },
                    ].map((item) => (
                      <div key={item.key}>
                        <FormFieldLabel label={item.label} tooltip={FIELD_TOOLTIPS[item.key]} />
                        <TextArea
                          rows={2}
                          disabled={isDisabled}
                          value={formData[item.key] || ""}
                          onChange={(e) => handleFieldChange(item.key, e.target.value)}
                        />
                      </div>
                    ))}
                  </Space>
                </Col>
              </Row>

              <Divider />

              <div style={{ display: "flex", justifyContent: "flex-end" }}>
                <Button
                  type={isDisabled ? "default" : "primary"}
                  htmlType="submit"
                  icon={<CheckOutlined />}
                  disabled={isDisabled}
                  loading={loading}
                >
                  {isDisabled ? "Submitted" : "Submit"}
                </Button>
              </div>
            </form>
          </Card>

          <Card title="Generated Prompt">
            <Space direction="vertical" size="middle" style={{ width: "100%" }}>
              {generateError && (
                <Alert
                  type="error"
                  showIcon
                  closable
                  onClose={() => setGenerateError("")}
                  message="Prompt Generation Error"
                  description={generateError}
                />
              )}
              <TextArea
                rows={7}
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder="Generated prompt will appear here..."
              />
              <Space wrap>
                <Button
                  icon={<SaveOutlined />}
                  loading={saving}
                  disabled={!prompt && !templateName}
                  onClick={handleSaveDraft}
                >
                  {templateParam ? "Overwrite Draft" : "Save As Draft"}
                </Button>
                <Button
                  type="primary"
                  icon={<SendOutlined />}
                  disabled={!prompt && !templateName}
                  onClick={() => setOpenApprove(true)}
                >
                  {buttonClicked === "Ask for approval" ? "Approval Sent" : "Send for Approval"}
                </Button>
              </Space>
            </Space>
          </Card>
        </Space>
      )}

      <ApprovalModal
        open={openApprove}
        onClose={() => setOpenApprove(false)}
        templateName={templateName}
        prompt={prompt}
        formData={formData}
        setButtonClicked={(val) => {
          setButtonClicked(val);
          if (val === "Ask for approval") {
            setOriginalStatus("Ask for approval");
          }
        }}
        setUpdateNotification={setUpdateNotification}
      />
    </div>
  );
}
