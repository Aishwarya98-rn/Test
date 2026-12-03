const SPRING_BASE_URL = 'https://10.117.4.16:3040';
const PYTHON_BASE_URL = 'https://10.117.4.16:5078';
const UNKNOWN_BASE_URL = 'http://10.117.4.16:5020';
export const API_ENDPOINTS = {
    CURRENT_USER: `${SPRING_BASE_URL}/current-user`,
    LOGIN: `${SPRING_BASE_URL}/login`,
    FORCE_LOGIN: `${SPRING_BASE_URL}/login?force=true`,
    SAVE_USER: `${SPRING_BASE_URL}/admin/user/saveuser`,
    LOGOUT: `${SPRING_BASE_URL}/logout/v2`,
    UPDATE_NOTIFICATION: (id) => `${SPRING_BASE_URL}/api/notifications/${id}/read`,
    GET_NOTIFICATION: (id) => `${SPRING_BASE_URL}/api/notifications/${id}`,
    WEBSOCKET_ENDPOINT: `${SPRING_BASE_URL}/ws`,
    REFRESH_TOKEN: `${SPRING_BASE_URL}/refreshtoken`,
    GET_ROLES: `${PYTHON_BASE_URL}/get_roles`,
    CREATE_ROLE: `${PYTHON_BASE_URL}/create_role`,
    GET_ADMINS: `${PYTHON_BASE_URL}/get_admins`,
    MODEL_SUMMARY: `${PYTHON_BASE_URL}/model_summary`,
    GET_BASELINE: `${PYTHON_BASE_URL}/get_baseline`,
    GET_FINETUNED: `${PYTHON_BASE_URL}/get_finetuned`,
    CALCULATE_DRIFT : `${PYTHON_BASE_URL}/calc_drift`,
    PROMPT_APPROVAL : `${PYTHON_BASE_URL}/prompt_approval`,
    GET_PROMPT_FOR_APPROVAL: `${PYTHON_BASE_URL}/get_prompt_for_approval`,
    GET_PERMISSION_MAPPINGS : `${PYTHON_BASE_URL}/get_permission_mappings`,
    RAG_PIPELINE : `${PYTHON_BASE_URL}/rag_pipeline`,
    DEPLOYED_TABLE : `${PYTHON_BASE_URL}/deployed_table`,
    SEARCH_USER : (userid) => `${PYTHON_BASE_URL}/user/searchuser/${userid}`,
    EDIT_USER : `${PYTHON_BASE_URL}/edit_user`,
    RAG_STORE: `${PYTHON_BASE_URL}/ragstore`,
    DELETE_RAG_PIPELINE: `${PYTHON_BASE_URL}/delete_rag_pipeline`,
    RAG_CHAT: `${PYTHON_BASE_URL}/ragchat`,
    RAG_SECURITY_TESTS_GENERATE:
        `${PYTHON_BASE_URL}/rag-security-tests/generate`,
    RAG_SECURITY_TESTS_EVALUATE:
        `${PYTHON_BASE_URL}/rag-security-tests/evaluate`,
    RAG_FOLLOWUPS: `${PYTHON_BASE_URL}/rag-followups`,
    EDIT_PROMPT: `${PYTHON_BASE_URL}/edit_prompt`,
    PROMPT_GENERATOR: `${PYTHON_BASE_URL}/prompt_generator`,
    PROMPT_STORE: `${PYTHON_BASE_URL}/prompt_store`,
    UTILIZATION_TABLE : `${PYTHON_BASE_URL}/utilization_table`,
    FEEDBACK : `${PYTHON_BASE_URL}/feedback`,
    DASHBOARD: `${PYTHON_BASE_URL}/dashboard`,
    VERSION_TABLE : `${UNKNOWN_BASE_URL}/versionTable`,
    GET_MODEL_DETAILS : `${PYTHON_BASE_URL}/get_model_details`,
    FEEDBACK_COUNTS: `${PYTHON_BASE_URL}/feedback_counts`,
    MARKETPLACE_REVIEW_INSIGHTS: `${PYTHON_BASE_URL}/marketplace_review_insights`,
    INPUT_MODEL_DETAILS: `${PYTHON_BASE_URL}/input_model_details`,
    FINETUNING: `${PYTHON_BASE_URL}/finetuning`,
    MODEL_METRICS_COMPARISON: `${PYTHON_BASE_URL}/model_metrics_comparison`,
    DEPLOYED : `${PYTHON_BASE_URL}/deployed`,
    DEPLOYED_TRANSFER: `${PYTHON_BASE_URL}/transfer_model`,
    DEPLOYMENT_STATUS: `${PYTHON_BASE_URL}/deploymentStatus`,
    GET_MODEL_LIST: `${PYTHON_BASE_URL}/get_model_list`,
    GET_MODEL_LIST_DEPLOYED: `${PYTHON_BASE_URL}/fetch_deployed_models`,
    QUANTIZATION: `${PYTHON_BASE_URL}/quantization`,
    PRUNING: `${PYTHON_BASE_URL}/pruning`,
    GET_PROMPTS: `${PYTHON_BASE_URL}/get_prompts`,
    GET_RAG_PROMPTS: `${PYTHON_BASE_URL}/get_rag_prompts`,
    RAG_PIPELINE_1: `${PYTHON_BASE_URL}/rag_pipeline1`,
    GET_INSTANCE_COST: `${PYTHON_BASE_URL}/get-instance-cost`,
    DOWNLOAD_SIZE_PREDICTION: `${PYTHON_BASE_URL}/download_size_prediction`,
    SAVE_SIZE_PREDICTIONS: `${PYTHON_BASE_URL}/save_size_predictions`,
    GET_USERS: `${PYTHON_BASE_URL}/get_users`,
    DELETE_USER: `${PYTHON_BASE_URL}/delete_user`,
    CREATE_ROLES: `${PYTHON_BASE_URL}/createroles`,
    REPORT: `${PYTHON_BASE_URL}/report`,
    GET_PERMISSIONS: `${PYTHON_BASE_URL}/get_permissions`,
    EDIT_PERMISSIONS: `${PYTHON_BASE_URL}/edit_permissions`,

    GENERATE_QA_DATASET:
        `${PYTHON_BASE_URL}/generate_qa_dataset`,

    CONFIRM_QA_DATASET: (jobId) =>
        `${PYTHON_BASE_URL}/confirm_qa_dataset/${jobId}`,

    QA_DATASET_STATUS: (jobId) =>
        `${PYTHON_BASE_URL}/qa_dataset_status/${jobId}`,

    DOWNLOAD_QA_DATASET: (jobId) =>
        `${PYTHON_BASE_URL}/download_qa_dataset/${jobId}`
}
