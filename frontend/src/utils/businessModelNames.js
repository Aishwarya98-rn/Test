// Presentation-only business names.
// Never use these labels as model identifiers in API requests.

const BUSINESS_MODEL_NAMES = Object.freeze({
  "Car": "Car Manual Assistant",
  "Bert_test_model_310125": "Employee Policy Assistant",
  "Test EMP - 1402": "HR Knowledge Assistant",
  "test_aws_marketing": "Marketing Insights Assistant",
  "Test_Marketing_model": "Campaign Performance Analyzer",
  "Test_Sales_Model": "Sales Knowledge Assistant",
  "Test_Sales_2": "Sales Performance Analyzer",
  "demo_mark_2310": "Customer Engagement Analyzer",

  // Dashboard utilization display names.
  "bert-base-uncased": "HR Policy Assistant",
  "distilbert-base-uncased": "Customer Support Classifier",
  "gpt2": "Enterprise Content Generator",
  "xlm-roberta-base": "Multilingual Document Analyzer",
  "h2o-danube3-500m-chat": "Enterprise Knowledge Assistant",

  // Additional business display names.
  "Test_EMP_Model": "Employee Services Assistant",
  "GPT_V39": "Employee Onboarding Assistant",
  "Test EMP 1402": "HR Document Assistant",
  "Test EMP-1402": "Employee Knowledge Assistant",
  "h2o_d500m": "Sales Intelligence Assistant",
  "h2o_500m": "Sales Analytics Assistant",
  "h2o-danu": "Employee Support Assistant",
  "Test_fin_model": "Sales Insights Assistant",
  "test_uv": "Sales Forecasting Assistant",
  "dryrun_mar_2210": "Marketing Campaign Assistant",
  "sales_fin_dry_run": "Sales Reporting Assistant",
  "Test_marketing_sales": "Marketing & Sales Insights",
  "champion": "Employee Knowledge Model",
  "test-1": "Financial Document Assistant",
  "demo123456": "Marketing Analytics Assistant",

  // Marketplace display names.
  "SocialMediaData DT v2": "Social Media Trend Analyzer",
  "SocialMediaData_DT_v2": "Social Media Insights Analyzer",
  "EmployeeSatisfaction_RF_v1": "Employee Satisfaction Predictor",
  "HeathReport_RF_v3": "Healthcare Report Analyzer v3",
  "HeathReport_RF_v3.2": "Healthcare Report Analyzer v3.2",
  "test_model1": "Enterprise Analytics Model",
  "Test_Marketing_Model": "Marketing Campaign Intelligence",
  "AirlinePassenger DT v1.5": "Airline Passenger Insights v1.5",
  "AirlinePassenger_DT_v1": "Airline Passenger Insights",
  "LoanDisbursement_RF_v12": "Loan Eligibility Analyzer",
  "xyz": "Enterprise Insights Analyzer",
  "test": "Model Performance Analyzer",
});

export function getBusinessModelName(name) {
  if (typeof name !== "string") return name;

  return Object.prototype.hasOwnProperty.call(
    BUSINESS_MODEL_NAMES,
    name
  )
    ? BUSINESS_MODEL_NAMES[name]
    : name;
}
