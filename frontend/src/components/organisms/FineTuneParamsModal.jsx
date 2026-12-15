import React, { useEffect, useState } from "react";
import { Button, Input, Modal, Select, Typography } from "antd";
import { FormFieldLabel } from "@/components/molecules/FormFieldLabel";

const { Text } = Typography;

export function FineTuneParamsModal({ open, onClose, additionalParameters, setAdditionalParameters }) {
  const [parameters, setParameters] = useState(additionalParameters);
  const [errorMessages, setErrorMessages] = useState({});
  const [isFormValid, setIsFormValid] = useState(true);

  useEffect(() => {
    setParameters(additionalParameters);
  }, [additionalParameters, open]);

  const validateLoRaR = (value) => {
    const n = parseInt(value, 10);
    return !Number.isNaN(n) && n >= 1 && n <= 64;
  };
  const validateMaxGradNorm = (value) => {
    const n = parseFloat(value);
    return !Number.isNaN(n) && n >= 0.1 && n <= 1.0;
  };
  const validateLoRaDropout = (value) => {
    const n = parseFloat(value);
    return !Number.isNaN(n) && n >= 0.0 && n <= 0.5;
  };
  const validateLoRaAlpha = (value) => {
    const n = parseFloat(value);
    return !Number.isNaN(n) && n >= 1 && n <= 128;
  };
  const validateWeightDecay = (value) => {
    const n = parseFloat(value);
    return !Number.isNaN(n) && n >= 0.0 && n <= 0.1;
  };

  useEffect(() => {
    const fns = {
      lora_r: validateLoRaR,
      max_grad_norm: validateMaxGradNorm,
      lora_dropout: validateLoRaDropout,
      lora_alpha: validateLoRaAlpha,
      weight_decay: validateWeightDecay,
    };
    const nextErrs = {};
    let valid = true;
    Object.entries(fns).forEach(([k, fn]) => {
      if (parameters[k] && !fn(parameters[k])) {
        valid = false;
        nextErrs[k] = `Invalid ${k.replace(/_/g, " ")}`;
      }
    });
    setErrorMessages(nextErrs);
    setIsFormValid(valid);
  }, [parameters]);

  const handleFieldChange = (name, value) => {
    setParameters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = () => {
    if (!isFormValid) return;
    setAdditionalParameters(parameters);
    onClose();
  };

  return (
    <Modal
      open={open}
      onCancel={onClose}
      title="Add Fine-tune Parameters"
      width={780}
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" disabled={!isFormValid} onClick={handleSubmit}>
          Submit
        </Button>,
      ]}
    >
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginTop: 12 }}>
        <div>
          <FormFieldLabel
            label="LoRA R"
            helper="Typically 1-64, depending on model size."
            tooltip="The rank used in Low-Rank Adaptation (LoRA) to control the number of trainable parameters."
          />
          <Input
            value={parameters.lora_r}
            onChange={(e) => handleFieldChange("lora_r", e.target.value)}
            status={errorMessages.lora_r ? "error" : ""}
          />
          {errorMessages.lora_r && <Text type="danger" style={{ fontSize: 12 }}>{errorMessages.lora_r}</Text>}
        </div>

        <div>
          <FormFieldLabel
            label="LoRA alpha"
            helper="Usually between 1-128."
            tooltip="The scaling factor for Low-Rank Adaptation to balance the new parameters' contribution."
          />
          <Input
            value={parameters.lora_alpha}
            onChange={(e) => handleFieldChange("lora_alpha", e.target.value)}
            status={errorMessages.lora_alpha ? "error" : ""}
          />
          {errorMessages.lora_alpha && <Text type="danger" style={{ fontSize: 12 }}>{errorMessages.lora_alpha}</Text>}
        </div>

        <div>
          <FormFieldLabel
            label="Max gradient norm"
            helper="Positive, usually 0.1 to 1.0"
            tooltip="The maximum norm for the gradients to prevent gradient explosion during training."
          />
          <Input
            value={parameters.max_grad_norm}
            onChange={(e) => handleFieldChange("max_grad_norm", e.target.value)}
            status={errorMessages.max_grad_norm ? "error" : ""}
          />
          {errorMessages.max_grad_norm && <Text type="danger" style={{ fontSize: 12 }}>{errorMessages.max_grad_norm}</Text>}
        </div>

        <div>
          <FormFieldLabel label="Gradient checkpointing" />
          <Select
            style={{ width: "100%" }}
            value={String(parameters.gradient_checkpointing)}
            onChange={(val) => handleFieldChange("gradient_checkpointing", val === "true")}
            options={[
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ]}
          />
        </div>

        <div>
          <FormFieldLabel label="Device map" />
          <Input
            placeholder="null"
            value={parameters.device_map || ""}
            onChange={(e) => handleFieldChange("device_map", e.target.value || null)}
          />
        </div>

        <div>
          <FormFieldLabel label="LLM API token" />
          <Input
            value={parameters.llm_apitoken || ""}
            onChange={(e) => handleFieldChange("llm_apitoken", e.target.value)}
          />
        </div>

        <div>
          <FormFieldLabel label="Target modules" />
          <Input
            placeholder="null"
            value={parameters.target_modules || ""}
            onChange={(e) => handleFieldChange("target_modules", e.target.value || null)}
          />
        </div>

        <div>
          <FormFieldLabel label="Quant toggle" />
          <Select
            style={{ width: "100%" }}
            value={String(parameters.quant_toggle)}
            onChange={(val) => handleFieldChange("quant_toggle", val === "true")}
            options={[
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ]}
          />
        </div>

        <div>
          <FormFieldLabel
            label="Use 4 bits"
            helper="True/False"
            tooltip="Whether to use 4-bit quantization to reduce model size and increase speed."
          />
          <Select
            style={{ width: "100%" }}
            value={String(parameters.use_4bit)}
            onChange={(val) => handleFieldChange("use_4bit", val === "true")}
            options={[
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ]}
          />
        </div>

        <div>
          <FormFieldLabel
            label="BNB 4 bits compute dty"
            helper="'fp32', 'fp16', 'bf16'"
            tooltip="The computation type used with 4-bit quantization for balancing speed and precision."
          />
          <Input
            value={parameters.bnb_4bit_compute_dtype}
            onChange={(e) => handleFieldChange("bnb_4bit_compute_dtype", e.target.value)}
          />
        </div>

        <div>
          <FormFieldLabel
            label="BNB 4 bit quant type"
            helper="'vector', 'minmax', 'nf4', 'adaptive'"
            tooltip="The quantization type used in 4-bit quantization to control the precision, including nf4."
          />
          <Input
            value={parameters.bnb_4bit_quant_type}
            onChange={(e) => handleFieldChange("bnb_4bit_quant_type", e.target.value)}
          />
        </div>

        <div>
          <FormFieldLabel label="Use nested quant" />
          <Select
            style={{ width: "100%" }}
            value={String(parameters.use_nested_quant)}
            onChange={(val) => handleFieldChange("use_nested_quant", val === "true")}
            options={[
              { value: "true", label: "True" },
              { value: "false", label: "False" },
            ]}
          />
        </div>

        <div>
          <FormFieldLabel
            label="LoRA dropout"
            helper="0.0 to 0.5"
            tooltip="The dropout rate applied to LoRA modules during training to prevent overfitting."
          />
          <Input
            value={parameters.lora_dropout}
            onChange={(e) => handleFieldChange("lora_dropout", e.target.value)}
            status={errorMessages.lora_dropout ? "error" : ""}
          />
          {errorMessages.lora_dropout && <Text type="danger" style={{ fontSize: 12 }}>{errorMessages.lora_dropout}</Text>}
        </div>

        <div>
          <FormFieldLabel
            label="Weight decay"
            helper="0.0 to 0.1"
            tooltip="The regularization parameter that penalizes large weights to prevent overfitting."
          />
          <Input
            value={parameters.weight_decay}
            onChange={(e) => handleFieldChange("weight_decay", e.target.value)}
            status={errorMessages.weight_decay ? "error" : ""}
          />
          {errorMessages.weight_decay && <Text type="danger" style={{ fontSize: 12 }}>{errorMessages.weight_decay}</Text>}
        </div>
      </div>
    </Modal>
  );
}
