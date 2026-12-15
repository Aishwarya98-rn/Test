import React, { useEffect, useState } from "react";
import { Button, Input, Modal } from "antd";

export function OptimizeSaveModal({ open, onClose, modelName, saveOptimization }) {
  const [name, setName] = useState(modelName || "");

  useEffect(() => {
    setName(modelName || "");
  }, [modelName, open]);

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Optimization Model"
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button
          key="save"
          type="primary"
          onClick={() => {
            onClose();
            saveOptimization();
          }}
        >
          Save
        </Button>,
      ]}
    >
      <Input
        placeholder="Enter name of model"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
    </Modal>
  );
}
