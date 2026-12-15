import { forwardRagSecurityRequest } from "@/utils/ragSecurityProxy";

const DERIVED_REPORT_URL = process.env.RAG_SECURITY_BACKEND_URL
  ? process.env.RAG_SECURITY_BACKEND_URL.replace(
      /\/rag-security\/analyze\/?$/,
      "/rag-security/flagged-report"
    )
  : null;

const REPORT_BACKEND_URL =
  process.env.RAG_SECURITY_FLAGGED_REPORT_BACKEND_URL ||
  DERIVED_REPORT_URL ||
  "https://127.0.0.1:5078/rag-security/flagged-report";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const scope = req.body?.scope ?? "auto";
  if (!["auto", "user", "all"].includes(scope)) {
    return res.status(400).json({
      error: "Invalid scope. Expected 'auto', 'user', or 'all'.",
    });
  }

  const timeRange = req.body?.time_range ?? "all";
  if (!["24h", "7d", "30d", "all"].includes(timeRange)) {
    return res.status(400).json({
      error: "Invalid time_range. Expected one of: 24h, 7d, 30d, all.",
    });
  }

  return forwardRagSecurityRequest({
    req,
    res,
    backendUrl: REPORT_BACKEND_URL,
    payload: {
      scope,
      time_range: timeRange,
    },
    timeoutMs: 45000,
  });
}
