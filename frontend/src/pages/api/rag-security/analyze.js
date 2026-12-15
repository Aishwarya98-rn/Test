import { forwardRagSecurityRequest } from "@/utils/ragSecurityProxy";

const BACKEND_URL =
  process.env.RAG_SECURITY_BACKEND_URL ||
  "https://127.0.0.1:5078/rag-security/analyze";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const pipeline = req.body?.pipeline;
  if (typeof pipeline !== "string" || !pipeline.trim()) {
    return res.status(400).json({
      error: "A RAG pipeline is required.",
    });
  }

  const scope = req.body?.scope ?? "user";
  if (scope !== "user" && scope !== "all") {
    return res.status(400).json({
      error: "Invalid scope. Expected 'user' or 'all'.",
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
    backendUrl: BACKEND_URL,
    payload: {
      pipeline: pipeline.trim(),
      scope,
      time_range: timeRange,
    },
  });
}
