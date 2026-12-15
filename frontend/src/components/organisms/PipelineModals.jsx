import React, { useEffect, useState } from "react";
import { Button, Card, Input, Modal, Select, Typography } from "antd";
import { FileAddOutlined, AppstoreOutlined } from "@ant-design/icons";

const { TextArea } = Input;
const { Text } = Typography;

export function PipelineSelectModal({
  open,
  onClose,
  openEditorModal,
  oldPipeline = [],
  setPipelineData,
  description,
  terraformCode,
  yamlCode,
}) {
  const [descriptionData, setDescriptionData] = useState("");
  const [selected, setSelected] = useState("");

  useEffect(() => {
    const match = oldPipeline.filter((e) => e.pipelineName === selected);
    if (selected === "Default") {
      setDescriptionData(description || "");
      return;
    }
    setDescriptionData("");
    if (match.length > 0) {
      setPipelineData(match[0]);
    } else if (selected) {
      setPipelineData({});
    }
  }, [selected]);

  const handleNext = () => {
    if (selected === "Default") {
      setPipelineData({
        pipelineName: "Default",
        terraformCode,
        yamlCode,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Model Pipeline"
      width={680}
      footer={[
        <Button key="next" type="primary" onClick={handleNext}>
          Next
        </Button>,
      ]}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
        <Card
          hoverable
          onClick={() => {
            onClose();
            openEditorModal();
          }}
          style={{ textAlign: "center", cursor: "pointer" }}
        >
          <FileAddOutlined style={{ fontSize: 34, color: "var(--kpmg-cobalt)" }} />
          <div style={{ marginTop: 8, fontWeight: 600 }}>Create new Pipeline</div>
        </Card>

        <Card style={{ textAlign: "center" }}>
          <AppstoreOutlined style={{ fontSize: 34, color: "var(--kpmg-cobalt)" }} />
          <div style={{ marginTop: 8 }}>
            <Select
              style={{ width: "100%" }}
              placeholder="Select Pipeline Template"
              value={selected || undefined}
              onChange={(val) => setSelected(val)}
              options={[
                { value: "Default", label: "Default" },
                ...oldPipeline.map((p) => ({
                  value: p.pipelineName,
                  label: p.pipelineName,
                })),
              ]}
            />
          </div>
        </Card>
      </div>

      <TextArea
        value={descriptionData}
        readOnly
        rows={6}
        style={{ marginTop: 16 }}
        placeholder="Select 'Default' to preview the default Terraform & YAML deployment pipeline description."
      />
    </Modal>
  );
}

export function PipelineEditorModal({
  open,
  onClose,
  pipelineData,
  setOldPipeline,
  setPipelineData,
  isUpdate,
}) {
  const [data, setData] = useState(pipelineData || { pipelineName: "", terraformCode: "", yamlCode: "" });

  useEffect(() => {
    setData(pipelineData || { pipelineName: "", terraformCode: "", yamlCode: "" });
  }, [pipelineData, open]);

  const handleSubmit = () => {
    if (!data?.pipelineName) return;
    if (data.pipelineName === "Default") {
      onClose();
      return;
    }
    setOldPipeline((prevData) => {
      const idx = prevData.findIndex((item) => item.pipelineName === data.pipelineName);
      let next;
      if (idx !== -1) {
        next = [...prevData];
        next[idx] = data;
      } else {
        next = [...prevData, data];
      }
      localStorage.setItem("oldPipeline", JSON.stringify(next));
      return next;
    });
    setPipelineData(data);
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title={`${isUpdate ? "Update " : "New "} Pipeline`}
      width={1000}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" onClick={handleSubmit}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ marginBottom: 14 }}>
        <Text strong style={{ display: "block", marginBottom: 6 }}>Pipeline Name:</Text>
        <Input
          value={data.pipelineName}
          placeholder="Pipeline Name"
          onChange={(e) => setData((prev) => ({ ...prev, pipelineName: e.target.value }))}
        />
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16 }}>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Terraform Code:</Text>
          <TextArea
            rows={14}
            value={data.terraformCode}
            placeholder="Input your terraform code for pipeline here"
            onChange={(e) => setData((prev) => ({ ...prev, terraformCode: e.target.value }))}
            style={{ fontFamily: "monospace", fontSize: 12 }}
          />
        </div>
        <div>
          <Text strong style={{ display: "block", marginBottom: 6 }}>Yaml Code:</Text>
          <TextArea
            rows={14}
            value={data.yamlCode}
            placeholder="Input your yaml code for pipeline here"
            onChange={(e) => setData((prev) => ({ ...prev, yamlCode: e.target.value }))}
            style={{ fontFamily: "monospace", fontSize: 12 }}
          />
        </div>
      </div>
    </Modal>
  );
}
