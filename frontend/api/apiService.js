import axios from "axios";
import { API_ENDPOINTS } from "./api";
import { data } from "autoprefixer";

export const getCurrentUser = (token) => {
    return axios.get(API_ENDPOINTS.CURRENT_USER,getHeaders(token));
}

export const doLogin = (data) => {
    return axios.post(API_ENDPOINTS.LOGIN,data);
}

export const doForceLogin = (data) => {
    return axios.post(API_ENDPOINTS.FORCE_LOGIN,data);
}

export const saveUser = (data,token) => {
    return axios.post(API_ENDPOINTS.SAVE_USER,data,getHeaders(token));
}

export const doLogout = (token) => {
    return axios.post(API_ENDPOINTS.LOGOUT,null,getHeaders(token));
}

export const updateNotifications = (id,token) => {
    return axios.post(API_ENDPOINTS.UPDATE_NOTIFICATION(id),null,getHeaders(token));
}

export const getNotifications = (id,token) => {
    return axios.get(API_ENDPOINTS.GET_NOTIFICATION(id), getHeaders(token));
}

export const refreshToken = (data) =>{
    return axios.post(API_ENDPOINTS.REFRESH_TOKEN,data)
}

export const getRoles = () => {
    const userId = parseInt(localStorage.getItem("userid"));
    return axios.post(API_ENDPOINTS.GET_ROLES, { user_id: userId });
}

export const createRole = (newRole) => {
    const userId = parseInt(localStorage.getItem("userid"));
    return axios.post(API_ENDPOINTS.CREATE_ROLE, { rolename: newRole, user_id: userId });
};

export const storePrompt = (data) => {
    return axios.post(API_ENDPOINTS.PROMPT_STORE, data);
};

export const getAdmins = () => {
    const userId = parseInt(localStorage.getItem("userid"));
    return axios.post(API_ENDPOINTS.GET_ADMINS, { user_id: userId });
}

export const getModelSummary = () => {
    const userId = parseInt(localStorage.getItem("userid"));
    return axios.post(API_ENDPOINTS.MODEL_SUMMARY, { user_id: userId });
};

export const getBaseline = (data) =>{
    return axios.post(API_ENDPOINTS.GET_BASELINE,data); 
}

export const getFineTuned = (data) =>{
    return axios.post(API_ENDPOINTS.GET_FINETUNED,data);
}

export const calcDrift = (data) => {
    return axios.post(API_ENDPOINTS.CALCULATE_DRIFT,data);
}

export const promptApproval = (data) => {
    return axios.post(API_ENDPOINTS.PROMPT_APPROVAL, data);
}

export const getPromptForApproval = (data) => {
    return axios.post(API_ENDPOINTS.GET_PROMPT_FOR_APPROVAL, data);
}

export const getPermissionMappings = (user_id) => {
    return axios.post(API_ENDPOINTS.GET_PERMISSION_MAPPINGS,{ "user_id": parseInt(user_id)});
}

export const ragPipeline = (data) => {
    return axios.post(API_ENDPOINTS.RAG_PIPELINE,data);
}

export const deployedTable  = () =>{
     return axios.post(API_ENDPOINTS.DEPLOYED_TABLE, {user_id:parseInt(localStorage.getItem('userid'))});
}

export const searchUser = (userid) =>{
    return axios.post(API_ENDPOINTS.SEARCH_USER(userid), { user_id: parseInt(localStorage.getItem('userid')) });
}

export const editUser = (data) => {
    return axios.put(API_ENDPOINTS.EDIT_USER,data);
}

export const ragStore = (data) => {
    return axios.post(API_ENDPOINTS.RAG_STORE,data);
}

export const deleteRagPipeline = (data) => {
    return axios.post(API_ENDPOINTS.DELETE_RAG_PIPELINE, data);
}

export const ragChat = (data) => {
    return axios.post(API_ENDPOINTS.RAG_CHAT,data);
}

export const generateRagSecurityTestDataset = (data) => {
    return axios.post(
        API_ENDPOINTS.RAG_SECURITY_TESTS_GENERATE,
        data
    );
}

export const evaluateRagSecurityAnswer = (data) => {
    return axios.post(
        API_ENDPOINTS.RAG_SECURITY_TESTS_EVALUATE,
        data,
        getHeaders(localStorage.getItem("token"))
    );
}

export const ragFollowups = (data) => {
    return axios.post(API_ENDPOINTS.RAG_FOLLOWUPS, data);
}

export const editPrompt = (data) => {
    return axios.post(API_ENDPOINTS.EDIT_PROMPT,data);
}

export const promptGenerator = (data) => {
    return axios.post(API_ENDPOINTS.PROMPT_GENERATOR,data);
}

export const promptStore = (data) => {
    return axios.post(API_ENDPOINTS.PROMPT_STORE,data);
}

export const utilizationTable = () => {
 return  axios.post(API_ENDPOINTS.UTILIZATION_TABLE,{ user_id: parseInt(localStorage.getItem("userid")) });
}

export const feedback = () => {
    return  axios.post(API_ENDPOINTS.FEEDBACK,{ user_id: parseInt(localStorage.getItem("userid")) });
}

export const dashboard = (userid) => {
    return axios.post(API_ENDPOINTS.DASHBOARD,{ user_id: userid});
}

export const versionTable = () => {
    return axios.get(API_ENDPOINTS.VERSION_TABLE);
}

export const getModelDetails = (modelName) =>{
    return axios.post(API_ENDPOINTS.GET_MODEL_DETAILS, { model_name: modelName, user_id: parseInt(localStorage.getItem("userid")) });
}

export const feedBackCounts = (modelName) =>{
    return axios.post(API_ENDPOINTS.FEEDBACK_COUNTS, { model_name: modelName, user_id: parseInt(localStorage.getItem("userid")) });
}

export const getMarketplaceReviewInsights = (modelName) =>{
    return axios.post(
        API_ENDPOINTS.MARKETPLACE_REVIEW_INSIGHTS,
        {
            model_name: modelName,
            user_id: parseInt(localStorage.getItem("userid"))
        }
    );
}

export const inputModelDetails = (data) => {
 return axios.post(API_ENDPOINTS.INPUT_MODEL_DETAILS, data);
}

export const fineTuning = (data) => {
    return axios.post(API_ENDPOINTS.FINETUNING, data);
}

export const modelMetricsComparison = (modelName) => {
    return axios.post(API_ENDPOINTS.MODEL_METRICS_COMPARISON, { model_name: modelName,user_id:parseInt(localStorage.getItem("userid")) });
}

export const deployed = (model, cloud,userModelName, functionName) => {
    return axios.post(API_ENDPOINTS.DEPLOYED, { model: model, deployedBy: localStorage.getItem("username"), cloud: cloud, user_model_name: userModelName, function_name: functionName, user_id: parseInt(localStorage.getItem("userid")) });
}

export const transferDeployed = (model) => {
    return axios.post(API_ENDPOINTS.DEPLOYED_TRANSFER, { model_name: model, user_id: parseInt(localStorage.getItem("userid")) });
}

export const deploymentStatus = () => {
    return axios.post(API_ENDPOINTS.DEPLOYMENT_STATUS, { user_id: parseInt(localStorage.getItem("userid")) })
}

export const getModelLists = async() =>{
    return axios.post(API_ENDPOINTS.GET_MODEL_LIST,{ user_id: parseInt(localStorage.getItem("userid")) });
} 
export const getModelDeployed = async() =>{
    return axios.post(API_ENDPOINTS.GET_MODEL_LIST_DEPLOYED,{ user_id: parseInt(localStorage.getItem("userid")) });
} 

export const quantization = (data) => {
   return axios.post(API_ENDPOINTS.QUANTIZATION,data);
}

export const pruning = (data) => {
    return axios.post(API_ENDPOINTS.PRUNING,data);
}
export const getPrompts = (data) => {
    return axios.post(API_ENDPOINTS.GET_PROMPTS,data);
}

export const getRagPrompts = (data) => {
    return axios.post(API_ENDPOINTS.GET_RAG_PROMPTS, data);
}

export const ragPipeline1 = (data) => {
    return axios.post(API_ENDPOINTS.RAG_PIPELINE_1, data);
}

export const getInstanceCost = (data) => {
    return axios.post(API_ENDPOINTS.GET_INSTANCE_COST, data);
}

export const downloadSizePrediction = (data) => {
    return axios.post(API_ENDPOINTS.DOWNLOAD_SIZE_PREDICTION,data, {});
}

export const saveSizePredictions = (data) => {
    return axios.post(API_ENDPOINTS.SAVE_SIZE_PREDICTIONS,data);
}

export const getUsers = () => {
    return axios.post(API_ENDPOINTS.GET_USERS, { user_id: localStorage.getItem('userid') });
}

export const deleteUser = (data) => {
    return axios.delete(API_ENDPOINTS.DELETE_USER, { data: data });
} 

export const createRoles = (data) => {
    return axios.post(API_ENDPOINTS.CREATE_ROLES, data);
}

export const getPermission = (role) => {
    return axios.post(API_ENDPOINTS.GET_PERMISSIONS,{ user_id: parseInt(localStorage.getItem("userid")), role: role });
}

export const editPermissions = (data) => {
    return axios.post(API_ENDPOINTS.EDIT_PERMISSIONS,data);
}

const getHeaders = (token) => {
    return {
        headers: {
            Authorization: `Bearer ${token}`,
        }
    }
}


// Conversational Agent Q&A Dataset Generator

export const generateQaDataset = (
    file,
    qaCount,
    modelId,
    outputFormat
) => {
    const formData = new FormData();

    formData.append(
        "file",
        file
    );

    formData.append(
        "qa_count",
        String(qaCount)
    );

    formData.append(
        "model_id",
        modelId
    );

    formData.append(
        "output_format",
        outputFormat
    );

    formData.append(
        "user_id",
        localStorage.getItem("userid")
    );

    return axios.post(
        API_ENDPOINTS.GENERATE_QA_DATASET,
        formData
    );
};


export const getQaDatasetStatus = (
    jobId
) => {
    return axios.get(
        API_ENDPOINTS.QA_DATASET_STATUS(
            jobId
        ),
        {
            params: {
                user_id:
                    localStorage.getItem(
                        "userid"
                    )
            }
        }
    );
};


export const confirmQaDataset = (
    jobId,
    continueGeneration
) => {
    return axios.post(
        API_ENDPOINTS.CONFIRM_QA_DATASET(
            jobId
        ),
        {
            user_id:
                localStorage.getItem(
                    "userid"
                ),
            continue_generation:
                continueGeneration
        }
    );
};


export const downloadQaDataset = (
    jobId
) => {
    return axios.get(
        API_ENDPOINTS.DOWNLOAD_QA_DATASET(
            jobId
        ),
        {
            params: {
                user_id:
                    localStorage.getItem(
                        "userid"
                    )
            },
            responseType: "blob"
        }
    );
};
