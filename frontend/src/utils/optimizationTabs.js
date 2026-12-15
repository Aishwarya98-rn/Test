export function getModelOptimizationTabs(hasPage) {
  return [
    { key: "optimization", label: "Optimization", path: "/model-optimization", allowed: hasPage ? hasPage("optimize model") : true },
    { key: "finetune", label: "LLM Fine-tune", path: "/fine-tune-LLM", allowed: hasPage ? hasPage("LLM Fine-tune") : true },
    { key: "rag", label: "RAG Pipeline", path: "/RAG-pipeline", allowed: hasPage ? hasPage("RAG pipeline") : true },
    { key: "role-aware-rag", label: "Role-Aware RAG", path: "/role-aware-rag", allowed: true },
    { key: "chat", label: "Chat", path: "/chat", allowed: hasPage ? hasPage("chat") : true },
    { key: "search-insights", label: "Search Insights", path: "/multi-model", allowed: true },
  ];
}
