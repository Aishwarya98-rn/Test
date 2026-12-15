import { useEffect, useState } from "react";
import { getPermissionMappings } from "@/api/apiService";

export const SIDEBAR_NAV_ITEMS = [
  { name: "Dashboard", paths: ["/dashboard"], currentPathname: "/dashboard", iconKey: "dashboard" },
  {
    name: "Model Management",
    currentPathname: "/model-marketplace",
    paths: ["/model-marketplace", "/model-comparison", "/monitoring-and-observability"],
    iconKey: "management",
  },
  {
    name: "Model Optimization",
    paths: [
      "/model-optimization",
      "/fine-tune-LLM",
      "/RAG-pipeline",
      "/role-aware-rag",
      "/chat",
      "/multi-model",
    ],
    currentPathname: "/model-optimization",
    iconKey: "optimization",
  },
  {
    name: "Q&A Dataset Generator",
    paths: ["/qa-dataset-generator"],
    currentPathname: "/qa-dataset-generator",
    iconKey: "qa",
  },
  {
    name: "Prompt Engineering",
    paths: ["/prompt-engineering", "/create-template"],
    currentPathname: "/prompt-engineering",
    iconKey: "prompt",
  },
  {
    name: "AI Security",
    paths: ["/ai-security"],
    currentPathname: "/ai-security",
    iconKey: "aisecurity",
  },
  {
    name: "Model Deployment",
    paths: ["/model-deployment"],
    currentPathname: "/model-deployment",
    iconKey: "deployment",
  },
  {
    name: "Access Management",
    permissionName: "Security and Compliance",
    paths: ["/security-and-compliance", "/RBAC"],
    currentPathname: "/security-and-compliance",
    iconKey: "access",
  },
  {
    name: "Model Marketplace",
    paths: ["/model-market-place", "/feedback"],
    currentPathname: "/model-market-place",
    iconKey: "marketplace",
  },
  {
    name: "Sizing Recommendation",
    paths: ["/sizing-recommendation"],
    currentPathname: "/sizing-recommendation",
    iconKey: "sizing",
  },
  { name: "FinOps", paths: ["/finops"], currentPathname: "/finops", iconKey: "finops" },
  { name: "Audit Trails", paths: ["/audit-logs"], currentPathname: "/audit-logs", iconKey: "audit" },
];

const NAV_INDEX_TO_MODULE_NAMES = {
  0: ["dashboard"],
  1: ["model management"],
  2: ["model optimization"],
  3: ["prompt engineering"],
  4: ["model deployment"],
  5: ["security and compliance", "access management"],
  6: ["model marketplace"],
  7: ["sizing recommendation"],
  8: ["audit trails", "audit logs"],
  9: ["finops"],
  10: ["ai security"],
  11: ["q&a dataset generator", "qa dataset generator"],
};

function resolvePermissionEntry(navList, navIndexOrName) {
  if (!Array.isArray(navList) || navList.length === 0) return {};

  if (typeof navIndexOrName === "string") {
    const target = navIndexOrName.trim().toLowerCase();
    const matched = navList.find(
      (entry) => String(entry?.navigation || "").trim().toLowerCase() === target
    );
    if (matched) return matched;
  }

  const candidateNames = NAV_INDEX_TO_MODULE_NAMES[navIndexOrName] || [];
  if (candidateNames.length > 0) {
    const matched = navList.find((entry) => {
      const navName = String(entry?.navigation || "").trim().toLowerCase();
      return candidateNames.some(
        (candidate) => navName === candidate || navName.includes(candidate)
      );
    });
    if (matched) return matched;
  }

  return typeof navIndexOrName === "number" ? navList[navIndexOrName] || {} : {};
}

export function useTabPermission(navIndex, userId) {
  const [tabPermission, setTabPermission] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    const storedPermissions = localStorage.getItem("sidebar");
    if (storedPermissions) {
      try {
        const parsed = JSON.parse(storedPermissions);
        if (active) {
          setTabPermission(resolvePermissionEntry(parsed, navIndex));
          setIsLoading(false);
        }
        return () => {
          active = false;
        };
      } catch {
        // fall through to fetch
      }
    }

    const resolvedUserId = userId || localStorage.getItem("userid");
    if (!resolvedUserId) {
      setIsLoading(false);
      return () => {
        active = false;
      };
    }

    getPermissionMappings(resolvedUserId)
      .then((res) => {
        if (!active) return;
        const nav = res.data?.navigation || [];
        localStorage.setItem("sidebar", JSON.stringify(nav));
        setTabPermission(resolvePermissionEntry(nav, navIndex));
        setIsLoading(false);
      })
      .catch(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [navIndex, userId]);

  const hasPage = (pageName) => {
    const pages = tabPermission?.page;
    if (!Array.isArray(pages)) return false;
    const target = String(pageName || "").trim().toLowerCase();
    return pages.some((entry) => String(entry || "").trim().toLowerCase() === target);
  };

  return { tabPermission, hasPage, isLoading };
}
