import { useEffect, useRef, useState } from "react";
import { useLocation } from "@/utils/navigation";
import {
  Button,
  Card,
  Col,
  Descriptions,
  Input,
  Row,
  Select,
  Space,
  Steps,
  Table,
  Tag,
  Typography,
  message,
} from "antd";
import {
  ArrowLeftOutlined,
  CloudUploadOutlined,
  CodeOutlined,
  ReloadOutlined,
} from "@ant-design/icons";
import { PageHeroBanner } from "../components/molecules/PageHeroBanner";
import { LoadingSpinner } from "../components/atoms/LoadingSpinner";
import { NoPermissionsState } from "../components/atoms/NoPermissionsState";
import { StatusTag } from "../components/atoms/StatusTag";
import { FormFieldLabel } from "../components/molecules/FormFieldLabel";
import {
  PipelineEditorModal,
  PipelineSelectModal,
} from "../components/organisms/PipelineModals";
import { useTabPermission } from "../utils/permissions";
import { deployed, deploymentStatus, getModelLists } from "../api/apiService";
import { getBusinessModelName } from "../utils/businessModelNames";
import {
  descriptionData,
  regionData,
  terraformData,
  vmSizeData,
  yamlData,
} from "../data/deploymentTemplates";

const { Text } = Typography;
const { TextArea } = Input;

const FUNCTION_OPTIONS = ["EMP", "SALES", "MARKETING", "FINANCE"];

export default function ModelDeploymentPage({ user_id }) {
  const location = useLocation();
  const { tabPermission, hasPage, isLoading: isALoading } = useTabPermission(4, user_id);

  const [activeTab, setActiveTab] = useState("status");
  const [showDetails, setShowDetails] = useState(false);
  const [labels, setLabels] = useState([]);
  const [tableData, setTableData] = useState([]);
  const [selectedDetails, setSelectedDetails] = useState({
    modelName: "",
uri: "",
    port: "",
    log: "",
    env: "",
  });

  const [modelList, setModelList] = useState({});
  const [modelType, setModelType] = useState("");
  const [model, setModel] = useState("");
  const [cloud, setCloud] = useState("");
  const [region, setRegion] = useState("");
  const [vmSize, setVmSize] = useState("");
  const [sourceEnv, setSourceEnv] = useState("");
  const [destEnv, setDestEnv] = useState("");
  const [functionName, setFunctionName] = useState("");
  const [userModelName, setUserModelName] = useState("");

  const [description, setDescription] = useState("");
  const [defaultTerraform, setDefaultTerraform] = useState("");
  const [defaultYaml, setDefaultYaml] = useState("");
  const [regionList, setRegionList] = useState([]);
  const [vmSizeList, setVmSizeList] = useState([]);

  const [openSelectModal, setOpenSelectModal] = useState(false);
  const [openEditorModal, setOpenEditorModal] = useState(false);
  const [isUpdatePipeline, setIsUpdatePipeline] = useState(false);

  const [oldPipeline, setOldPipeline] = useState(() => {
    try {
      const stored = localStorage.getItem("oldPipeline");
      return stored ? JSON.parse(stored) : [];
    } catch {
      return [];
    }
  });
  const [pipelineData, setPipelineData] = useState({});
  const [sizingHandoff, setSizingHandoff] = useState(null);

  const [loadingStatusTable, setLoadingStatusTable] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [deployStage, setDeployStage] = useState({
    active: false,
    build: false,
    test: false,
    deploy: false,
  });
  const timersRef = useRef([]);

  useEffect(() => {
    localStorage.setItem("oldPipeline", JSON.stringify(oldPipeline));
  }, [oldPipeline]);

  useEffect(() => {
    return () => {
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, []);

  // Query string handoff (?Deployment+Option)
  useEffect(() => {
    try {
      const qs = location.search?.replace(/^\?/, "").split("+").join(" ");
      if (qs === "Deployment Option") {
        setActiveTab("option");
      }
    } catch {
      // ignore
    }
  }, [location.search]);

  // Sizing handoff via sessionStorage
  useEffect(() => {
    const storedHandoff = sessionStorage.getItem("sizingDeploymentHandoff");
    if (!storedHandoff) return;
    try {
      const handoff = JSON.parse(storedHandoff);
      if (handoff.source !== "sizing-recommendation") return;
      setSizingHandoff(handoff);
      setActiveTab("option");
      setModelType(handoff.optimizationTechnique || "");
      setModel(handoff.model || "");
      setCloud(handoff.cloud || "");
    } catch (error) {
      console.error("Invalid sizing deployment handoff:", error);
    }
  }, []);

  useEffect(() => {
    if (cloud === "AWS") {
      setDescription(descriptionData.aws);
      setDefaultTerraform(terraformData.aws);
      setDefaultYaml(yamlData.aws);
      setRegionList(regionData.aws);
      setVmSizeList(vmSizeData.aws);
    } else if (cloud === "Azure") {
      setDescription(descriptionData.azure);
      setDefaultTerraform(terraformData.azure);
      setDefaultYaml(yamlData.azure);
      setRegionList(regionData.azure);
      setVmSizeList(vmSizeData.azure);
    } else if (cloud === "GCP") {
      setDescription(descriptionData.gcp);
      setDefaultTerraform(terraformData.gcp);
      setDefaultYaml(yamlData.gcp);
      setRegionList(regionData.gcp);
      setVmSizeList(vmSizeData.gcp);
    } else {
      setDescription("");
      setDefaultTerraform("");
      setDefaultYaml("");
      setRegionList([]);
      setVmSizeList([]);
    }
    setDeployStage({ active: false, build: false, test: false, deploy: false });
  }, [cloud]);

  useEffect(() => {
    if (!sizingHandoff || !defaultTerraform || !defaultYaml) return;
    setPipelineData({
      pipelineName: "Default",
      terraformCode: defaultTerraform,
      yamlCode: defaultYaml,
    });
    const recommendedVm = sizingHandoff.vmSize || "";
    if (recommendedVm) {
      setVmSizeList((current) =>
        current.includes(recommendedVm) ? current : [...current, recommendedVm]
      );
      setVmSize(recommendedVm);
    }
    sessionStorage.removeItem("sizingDeploymentHandoff");
    setSizingHandoff(null);
  }, [sizingHandoff, defaultTerraform, defaultYaml]);

  const getDeploymentTabData = () => {
    setLoadingStatusTable(true);
    deploymentStatus()
      .then((res) => {
        setLabels(Array.isArray(res.data?.labels) ? res.data.labels : []);
        setTableData(Array.isArray(res.data?.data) ? res.data.data : []);
      })
      .catch((err) => {
        console.error(err);
      })
      .finally(() => setLoadingStatusTable(false));
  };

  useEffect(() => {
    getDeploymentTabData();
    getModelLists()
      .then((res) => {
        setModelList(res.data || {});
      })
      .catch((err) => {
        message.error(
          String(err?.message || "").includes("403")
            ? "No enough permissions for user!"
            : err?.message || "Failed to load models"
        );
      });
  }, []);

  const handleDeploy = () => {
    if (!model) return;
    if (!functionName) return message.warning("Function Name required!");
    if (!userModelName) return message.warning("User Model Name required!");
    if (!region) return message.warning("Region Name required!");
    if (!vmSize) return message.warning("VM Size required!");
    if (!sourceEnv) return message.warning("Select source environment required!");
    if (!destEnv) return message.warning("Select destination environment required!");

    setDeploying(true);
    setDeployStage({ active: true, build: false, test: false, deploy: false });

    deployed(model, cloud, userModelName, functionName)
      .then(() => {
        timersRef.current.forEach((t) => clearTimeout(t));
        timersRef.current = [
          setTimeout(() => {
            setDeployStage((prev) => ({ ...prev, build: true }));
          }, 3000),
          setTimeout(() => {
            setDeployStage((prev) => ({ ...prev, test: true }));
          }, 8000),
          setTimeout(() => {
            setDeployStage((prev) => ({ ...prev, deploy: true }));
            setDeploying(false);
            message.success("Model Deployed Successfully!");
          }, 15000),
        ];
      })
      .catch(() => {
        setDeploying(false);
        setDeployStage({ active: false, build: false, test: false, deploy: false });
        message.error("Failed in deploying Model");
      });
  };

  const heroTabs = [];
  if (hasPage("deployment status")) {
    heroTabs.push({ key: "status", label: "Deployment Status" });
  }
  if (hasPage("deployment option")) {
    heroTabs.push({ key: "option", label: "Deployment Options" });
  }

  const columns = labels.map((label, idx) => ({
    title: label,
    key: `col_${idx}`,
    render: (_, row) => {
      const val = row?.list?.[idx];
      if (String(label).toLowerCase().includes("status") || val === "RUNNING" || val === "Failed") {
        return <StatusTag status={val} />;
      }
      if (String(label).toLowerCase() === "model") {
        return getBusinessModelName(val) ?? "-";
      }
      return val ?? "-";
    },
  }));

  const currentStepIndex = !deployStage.active
    ? -1
    : deployStage.deploy
    ? 2
    : deployStage.test
    ? 1
    : deployStage.build
    ? 1
    : 0;

  return (
    <div>
      <PageHeroBanner
        title="Model Deployment"
        subtitle="Inspect deployment runtime health and provision models across cloud targets"
        tabs={heroTabs}
        activeKey={activeTab}
        onTabChange={(key) => {
          setActiveTab(key);
          if (key === "status") {
            setShowDetails(false);
            getDeploymentTabData();
          }
        }}
      />

      {isALoading ? (
        <LoadingSpinner tip="Loading permissions..." />
      ) : tabPermission?.page?.length === 0 ? (
        <NoPermissionsState />
      ) : activeTab === "status" ? (
        showDetails ? (
          <Card
            title="Deployment Details"
            extra={
              <Button icon={<ArrowLeftOutlined />} onClick={() => setShowDetails(false)}>
                Back to Deployment Status
              </Button>
            }
          >
            <Space direction="vertical" size="large" style={{ width: "100%" }}>
              <Descriptions bordered column={{ xs: 1, md: 3 }}>
                <Descriptions.Item label="Model Name" span={3}>
  {selectedDetails.modelName || "-"}
</Descriptions.Item>
<Descriptions.Item label="Deployment Environment">
                  {selectedDetails.env || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="IP Address of Target Instance">
                  {selectedDetails.uri || "-"}
                </Descriptions.Item>
                <Descriptions.Item label="Port">
                  {selectedDetails.port || "-"}
                </Descriptions.Item>
              </Descriptions>
              <div>
                <Text strong style={{ display: "block", marginBottom: 8 }}>
                  Log Info
                </Text>
                <TextArea value={selectedDetails.log || ""} readOnly rows={10} />
              </div>
            </Space>
          </Card>
        ) : (
          <Card
            title="Active Deployments"
            extra={
              <Button
                icon={<ReloadOutlined />}
                loading={loadingStatusTable}
                onClick={getDeploymentTabData}
              >
                Refresh
              </Button>
            }
          >
            <Text type="secondary" style={{ display: "block", marginBottom: 12 }}>
              Click any row to inspect target instance URI, port, and deployment logs.
            </Text>
            <Table
              rowKey={(record, idx) => `${record?.uri || "row"}-${idx}`}
              columns={columns}
              dataSource={tableData}
              loading={loadingStatusTable}
              scroll={{ x: "max-content" }}
              onRow={(record) => ({
                style: { cursor: "pointer" },
                onClick: () => {
                  setSelectedDetails({
                    modelName: getBusinessModelName(record.list?.[0]) || record.list?.[0] || "",
port: record.port,
                    log: record.info,
                    uri: record.uri,
                    env: record.list?.[1] || "",
                  });
                  setShowDetails(true);
                },
              })}
            />
          </Card>
        )
      ) : (
        <Space direction="vertical" size="large" style={{ width: "100%" }}>
          <Card title="Model Selection & Cloud Target">
            <Row gutter={[16, 16]}>
              <Col xs={24} md={8}>
                <FormFieldLabel label="Select Model Optimization Technique" required />
                <Select
                  style={{ width: "100%" }}
                  placeholder="--- Select Technique ---"
                  value={modelType || undefined}
                  options={Object.keys(modelList).map((k) => ({ value: k, label: k }))}
                  onChange={(val) => {
                    setModelType(val);
                    setModel("");
                    setPipelineData((prev) => ({ ...prev, pipelineName: "" }));
                  }}
                />
              </Col>

              {modelType && (
                <Col xs={24} md={8}>
                  <FormFieldLabel label="Select Model" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Select Model ---"
                    value={model || undefined}
                    options={(modelList[modelType] || []).map((item) => ({
                      value: item[0],
                      label: `${getBusinessModelName(item[0])},${item[1]}`,
                    }))}
                    onChange={(val) => setModel(val)}
                  />
                </Col>
              )}

              {model && (
                <Col xs={24} md={8}>
                  <FormFieldLabel label="Deploy to Cloud" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Deploy to Cloud ---"
                    value={cloud || undefined}
                    options={[
                      { value: "Azure", label: "Azure" },
                      { value: "GCP", label: "GCP" },
                      { value: "AWS", label: "AWS" },
                      { value: "Private Cloud", label: "Private Cloud" },
                    ]}
                    onChange={(val) => {
                      setCloud(val);
                      if (val) setOpenSelectModal(true);
                    }}
                  />
                </Col>
              )}
            </Row>
          </Card>

          {pipelineData?.pipelineName && (
            <Card
              title="Deployment Configuration"
              extra={
                <Space>
                  <Button
                    icon={<CodeOutlined />}
                    onClick={() => {
                      setIsUpdatePipeline(true);
                      setOpenEditorModal(true);
                    }}
                  >
                    Check Current Pipeline
                  </Button>
                  <Button
                    type="primary"
                    icon={<CloudUploadOutlined />}
                    loading={deploying}
                    onClick={handleDeploy}
                  >
                    Deploy
                  </Button>
                </Space>
              }
            >
              <Row gutter={[16, 16]}>
                <Col xs={24} md={12}>
                  <FormFieldLabel label="Pipeline Name" required />
                  <Input value={pipelineData.pipelineName} readOnly />
                </Col>
                <Col xs={24} md={12}>
                  <FormFieldLabel label="Model Name" required />
                  <Input value={model} readOnly />
                </Col>

                <Col xs={24} md={12}>
                  <FormFieldLabel label="Select Region" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Select Region ---"
                    value={region || undefined}
                    options={regionList.map((r) => ({ value: r, label: r }))}
                    onChange={(val) => setRegion(val)}
                  />
                </Col>
                <Col xs={24} md={12}>
                  <FormFieldLabel label="Select VM Size" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Select VM Size ---"
                    value={vmSize || undefined}
                    options={vmSizeList.map((v) => ({ value: v, label: v }))}
                    onChange={(val) => setVmSize(val)}
                  />
                </Col>

                <Col xs={24} md={12}>
                  <FormFieldLabel label="Select Source Environment" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Select Source Environment ---"
                    value={sourceEnv || undefined}
                    options={[
                      { value: "UAT", label: "UAT" },
                      { value: "DEV", label: "DEV" },
                    ]}
                    onChange={(val) => setSourceEnv(val)}
                  />
                </Col>
                <Col xs={24} md={12}>
                  <FormFieldLabel label="Deploy to Environment" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Deploy to Environment ---"
                    value={destEnv || undefined}
                    options={[
                      { value: "UAT", label: "UAT" },
                      { value: "PROD", label: "PROD" },
                      { value: "UAT and PROD", label: "UAT and PROD" },
                    ]}
                    onChange={(val) => setDestEnv(val)}
                  />
                </Col>

                <Col xs={24} md={12}>
                  <FormFieldLabel label="Select Function Name" required />
                  <Select
                    style={{ width: "100%" }}
                    placeholder="--- Select Function Name ---"
                    value={functionName || undefined}
                    options={FUNCTION_OPTIONS.map((f) => ({ value: f, label: f }))}
                    onChange={(val) => setFunctionName(val)}
                  />
                </Col>
                <Col xs={24} md={12}>
                  <FormFieldLabel label="Enter Name for Model" required />
                  <Input
                    value={userModelName}
                    onChange={(e) => setUserModelName(e.target.value)}
                    placeholder="Enter Name for Model"
                  />
                </Col>
              </Row>
            </Card>
          )}

          {deployStage.active && (
            <Card title="Deploying Model">
              <Steps
                current={currentStepIndex}
                items={[
                  {
                    title: "Building",
                    status: deployStage.build ? "finish" : "process",
                  },
                  {
                    title: "Testing",
                    status: deployStage.test
                      ? "finish"
                      : deployStage.build
                      ? "process"
                      : "wait",
                  },
                  {
                    title: "Deployed",
                    status: deployStage.deploy
                      ? "finish"
                      : deployStage.test
                      ? "process"
                      : "wait",
                  },
                ]}
              />
            </Card>
          )}
        </Space>
      )}

      <PipelineSelectModal
        open={openSelectModal}
        onClose={() => setOpenSelectModal(false)}
        openEditorModal={() => {
          setIsUpdatePipeline(false);
          setOpenEditorModal(true);
        }}
        oldPipeline={oldPipeline}
        setPipelineData={setPipelineData}
        description={description}
        terraformCode={defaultTerraform}
        yamlCode={defaultYaml}
      />

      <PipelineEditorModal
        open={openEditorModal}
        onClose={() => {
          setOpenEditorModal(false);
          setIsUpdatePipeline(false);
        }}
        pipelineData={pipelineData}
        setPipelineData={setPipelineData}
        setOldPipeline={setOldPipeline}
        isUpdate={isUpdatePipeline}
      />
    </div>
  );
}
