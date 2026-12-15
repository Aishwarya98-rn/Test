import axios from "axios";
import { API_ENDPOINTS } from "./endpoints";

const getHeaders = (token) => ({
  headers: {
    Authorization: `Bearer ${token}`,
  },
});

export const getCurrentUser = (token) => axios.get(API_ENDPOINTS.CURRENT_USER, getHeaders(token));
export const doLogin = (data) => axios.post(API_ENDPOINTS.LOGIN, data);
export const doForceLogin = (data) => axios.post(API_ENDPOINTS.FORCE_LOGIN, data);
export const saveUser = (data, token) => axios.post(API_ENDPOINTS.SAVE_USER, data, getHeaders(token));
export const doLogout = (token) => axios.post(API_ENDPOINTS.LOGOUT, null, getHeaders(token));
export const updateNotifications = (id, token) => axios.post(API_ENDPOINTS.UPDATE_NOTIFICATION(id), null, getHeaders(token));
export const getNotifications = (id, token) => axios.get(API_ENDPOINTS.GET_NOTIFICATION(id), getHeaders(token));
export const refreshToken = (data) => axios.post(API_ENDPOINTS.REFRESH_TOKEN, data);
export const resetPassword = (data, token) => axios.post(API_ENDPOINTS.RESET_PASSWORD, data, getHeaders(token));

export const getRoles = () => {
  const userId = parseInt(localStorage.getItem("userid"), 10);
  return axios.post(API_ENDPOINTS.GET_ROLES, { user_id: userId });
};

export const createRole = (newRole) => {
  const userId = parseInt(localStorage.getItem("userid"), 10);
  return axios.post(API_ENDPOINTS.CREATE_ROLE, { rolename: newRole, user_id: userId });
};

export const storePrompt = (data) => axios.post(API_ENDPOINTS.PROMPT_STORE, data);

export const getAdmins = () => {
  const userId = parseInt(localStorage.getItem("userid"), 10);
  return axios.post(API_ENDPOINTS.GET_ADMINS, { user_id: userId });
};


// Dashboard model-summary normalization only.
// Do not use this for authentication roles or other features.
function normalizeDashboardModelSummary(rows) {
  if (!Array.isArray(rows)) return rows;

  const result = [];
  let financeRow = null;

  for (const item of rows) {
    const name = item?.["Function Name"];

    const isFinance =
      typeof name === "string" &&
      name.trim().toUpperCase() === "FINANCE";

    if (!isFinance) {
      result.push(item);
      continue;
    }

    const counts = item["Environment Counts"] || {};

    // Validate numeric values rather than silently
    // dropping invalid counts.
    const normalizedCounts = {};

    for (const [key, value] of Object.entries(counts)) {
      const number = Number(value);

      if (
        value === null ||
        value === "" ||
        !Number.isFinite(number)
      ) {
        throw new Error(
          "Invalid Finance environment count: " + key
        );
      }

      normalizedCounts[key] = number;
    }

    if (!financeRow) {
      financeRow = {
        ...item,
        "Function Name": "FINANCE",
        "Environment Counts": normalizedCounts,
      };

      result.push(financeRow);
      continue;
    }

    // Avoid silently discarding conflicting metadata.
    const metadataKeys = new Set([
      ...Object.keys(financeRow),
      ...Object.keys(item),
    ]);

    metadataKeys.delete("Function Name");
    metadataKeys.delete("Environment Counts");

    for (const key of metadataKeys) {
      if (
        JSON.stringify(financeRow[key]) !==
        JSON.stringify(item[key])
      ) {
        throw new Error(
          "Conflicting Finance metadata: " + key
        );
      }
    }

    for (
      const [environment, count]
      of Object.entries(normalizedCounts)
    ) {
      financeRow["Environment Counts"][environment] =
        (financeRow["Environment Counts"][environment] || 0)
        + count;
    }
  }

  return result;
}

export const getModelSummary = () => {
  const userId = parseInt(localStorage.getItem("userid"), 10);

  return axios
    .post(API_ENDPOINTS.MODEL_SUMMARY, { user_id: userId })
    .then((response) => ({
      ...response,
      data: normalizeDashboardModelSummary(response.data),
    }));
};

export const getBaseline = (data) => axios.post(API_ENDPOINTS.GET_BASELINE, data);
export const getFineTuned = (data) => axios.post(API_ENDPOINTS.GET_FINETUNED, data);
export const calcDrift = (data) => axios.post(API_ENDPOINTS.CALCULATE_DRIFT, data);
export const promptApproval = (data) => axios.post(API_ENDPOINTS.PROMPT_APPROVAL, data);
export const getPromptForApproval = (data) => axios.post(API_ENDPOINTS.GET_PROMPT_FOR_APPROVAL, data);
export const getPermissionMappings = (user_id) =>
  axios.post(API_ENDPOINTS.GET_PERMISSION_MAPPINGS, { user_id: parseInt(user_id, 10) });

export const ragPipeline = (data) => axios.post(API_ENDPOINTS.RAG_PIPELINE, data);

export const deployedTable = () =>
  axios.post(API_ENDPOINTS.DEPLOYED_TABLE, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const getModelMetrics = (modelName, deploymentId) =>
  axios.post(API_ENDPOINTS.MODEL_METRICS, {
    model_name: modelName,
    deployment_id: deploymentId,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const searchUser = (userid) =>
  axios.post(API_ENDPOINTS.SEARCH_USER(userid), { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const editUser = (data) => axios.put(API_ENDPOINTS.EDIT_USER, data);
export const ragStore = (data) => axios.post(API_ENDPOINTS.RAG_STORE, data, getHeaders(localStorage.getItem("token")));
export const deleteRagPipeline = (data) => axios.post(API_ENDPOINTS.DELETE_RAG_PIPELINE, data, getHeaders(localStorage.getItem("token")));
export const getRagPipelineDetails = (data) => axios.post(API_ENDPOINTS.RAG_PIPELINE_DETAILS, data, getHeaders(localStorage.getItem("token")));
export const getRagPipelineFileSummary = (data) => axios.post(API_ENDPOINTS.RAG_PIPELINE_FILE_SUMMARY, data, getHeaders(localStorage.getItem("token")));
export const ragChat = (data, signal) =>
 axios.post(API_ENDPOINTS.RAG_CHAT, data, {
  ...getHeaders(localStorage.getItem("token")),
  signal,
 });
export const generateRagSecurityTestDataset = (data) =>
  axios.post(API_ENDPOINTS.RAG_SECURITY_TESTS_GENERATE, data, getHeaders(localStorage.getItem("token")));
export const evaluateRagSecurityAnswer = (data) =>
  axios.post(
    API_ENDPOINTS.RAG_SECURITY_TESTS_EVALUATE,
    data,
    getHeaders(localStorage.getItem("token"))
  );
export const ragChatClassifyIntent = (data, signal) =>
 axios.post(API_ENDPOINTS.RAG_CHAT_CLASSIFY_INTENT, data, {
  ...getHeaders(localStorage.getItem("token")),
  signal,
 });

export const ragChatCancel = (data) =>
 axios.post(API_ENDPOINTS.RAG_CHAT_CANCEL, data, {
  ...getHeaders(localStorage.getItem("token")),
 });

export const ragChatExportPdf = (data) =>
 axios.post(API_ENDPOINTS.RAG_CHAT_EXPORT_PDF, data, {
  ...getHeaders(localStorage.getItem("token")),
  responseType: "blob",
 });

export const ragFollowups = (data) => axios.post(API_ENDPOINTS.RAG_FOLLOWUPS, data, getHeaders(localStorage.getItem("token")));
export const editPrompt = (data) => axios.post(API_ENDPOINTS.EDIT_PROMPT, data);
export const promptGenerator = (data) => axios.post(API_ENDPOINTS.PROMPT_GENERATOR, data);
export const promptStore = (data) => axios.post(API_ENDPOINTS.PROMPT_STORE, data);
export const downloadPrompt = (data) => axios.post(API_ENDPOINTS.DOWNLOAD_PROMPT, data, { responseType: "blob" });

export const utilizationTable = () =>
  axios.post(API_ENDPOINTS.UTILIZATION_TABLE, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const feedback = () =>
  axios.post(API_ENDPOINTS.FEEDBACK, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const dashboard = (userid) => axios.post(API_ENDPOINTS.DASHBOARD, { user_id: userid });
export const versionTable = () => axios.get(API_ENDPOINTS.VERSION_TABLE);

export const getModelDetails = (modelName) =>
  axios.post(API_ENDPOINTS.GET_MODEL_DETAILS, {
    model_name: modelName,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const feedBackCounts = (modelName) =>
  axios.post(API_ENDPOINTS.FEEDBACK_COUNTS, {
    model_name: modelName,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const getMarketplaceReviewInsights = (modelName) =>
  axios.post(API_ENDPOINTS.MARKETPLACE_REVIEW_INSIGHTS, {
    model_name: modelName,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const inputModelDetails = (data) => {
  const rawUserId = localStorage.getItem("userid");
  const userId = Number(rawUserId);

  if (
    !rawUserId ||
    !/^\d+$/.test(rawUserId) ||
    !Number.isSafeInteger(userId) ||
    userId <= 0
  ) {
    return Promise.reject(
      new Error("Invalid user session. Please sign in again.")
    );
  }

  return axios.post(API_ENDPOINTS.INPUT_MODEL_DETAILS, {
    ...data,
    user_id: userId,
  });
};
export const fineTuning = (data) => axios.post(API_ENDPOINTS.FINETUNING, data);
export const uploadFinetuneDocument = (formData) =>
  axios.post(API_ENDPOINTS.FINETUNE_DOCUMENT, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });

export const modelMetricsComparison = (modelName) =>
  axios.post(API_ENDPOINTS.MODEL_METRICS_COMPARISON, {
    model_name: modelName,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const deployed = (model, cloud, userModelName, functionName) =>
  axios.post(API_ENDPOINTS.DEPLOYED, {
    model,
    deployedBy: localStorage.getItem("username"),
    cloud,
    user_model_name: userModelName,
    function_name: functionName,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const transferDeployed = (model) =>
  axios.post(API_ENDPOINTS.DEPLOYED_TRANSFER, {
    model_name: model,
    user_id: parseInt(localStorage.getItem("userid"), 10),
  });

export const deploymentStatus = () =>
  axios.post(API_ENDPOINTS.DEPLOYMENT_STATUS, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const getModelLists = async () =>
  axios.post(API_ENDPOINTS.GET_MODEL_LIST, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const getModelDeployed = async () =>
  axios.post(API_ENDPOINTS.GET_MODEL_LIST_DEPLOYED, { user_id: parseInt(localStorage.getItem("userid"), 10) });

export const quantization = (data) => axios.post(API_ENDPOINTS.QUANTIZATION, data);
export const pruning = (data) => axios.post(API_ENDPOINTS.PRUNING, data);
export const getPrompts = (data) => axios.post(API_ENDPOINTS.GET_PROMPTS, data);
export const getRagPrompts = (data) => axios.post(API_ENDPOINTS.GET_RAG_PROMPTS, data);
export const uploadRagDocumentEncrypt = (formData) =>
  axios.post(API_ENDPOINTS.RAG_DOCUMENT_ENCRYPT, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
export const ragPipeline1 = (data) => axios.post(API_ENDPOINTS.RAG_PIPELINE_1, data);
export const getInstanceCost = (data) => axios.post(API_ENDPOINTS.GET_INSTANCE_COST, data);
export const downloadSizePrediction = (data) => axios.post(API_ENDPOINTS.DOWNLOAD_SIZE_PREDICTION, data, {});
export const saveSizePredictions = (data) => axios.post(API_ENDPOINTS.SAVE_SIZE_PREDICTIONS, data);

export const getUsers = () =>
  axios.post(API_ENDPOINTS.GET_USERS, { user_id: localStorage.getItem("userid") });

export const deleteUser = (data) => axios.delete(API_ENDPOINTS.DELETE_USER, { data });
export const createRoles = (data) => axios.post(API_ENDPOINTS.CREATE_ROLES, data);
export const generateComplianceReport = (data) => axios.post(API_ENDPOINTS.REPORT, data);

export const getPermission = (role) =>
  axios.post(API_ENDPOINTS.GET_PERMISSIONS, {
    user_id: parseInt(localStorage.getItem("userid"), 10),
    role,
  });

export const editPermissions = (data) => axios.post(API_ENDPOINTS.EDIT_PERMISSIONS, data);

export const generateQaDataset = (file, qaCount, modelId, outputFormat) => {
  const formData = new FormData();
  formData.append("file", file);
  formData.append("qa_count", String(qaCount));
  formData.append("model_id", modelId);
  formData.append("output_format", outputFormat);
  formData.append("user_id", localStorage.getItem("userid"));
  return axios.post(API_ENDPOINTS.GENERATE_QA_DATASET, formData);
};

export const getQaDatasetStatus = (jobId) =>
  axios.get(API_ENDPOINTS.QA_DATASET_STATUS(jobId), {
    params: { user_id: localStorage.getItem("userid") },
  });

export const confirmQaDataset = (jobId, continueGeneration) =>
  axios.post(API_ENDPOINTS.CONFIRM_QA_DATASET(jobId), {
    user_id: localStorage.getItem("userid"),
    continue_generation: continueGeneration,
  });

export const downloadQaDataset = (jobId) =>
  axios.get(API_ENDPOINTS.DOWNLOAD_QA_DATASET(jobId), {
    params: { user_id: localStorage.getItem("userid") },
    responseType: "blob",
  });
