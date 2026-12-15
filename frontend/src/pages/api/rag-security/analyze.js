import fs from "fs";
import https from "https";

const AUTH_URL =
  process.env.RAG_SECURITY_AUTH_URL ||
  "https://10.117.4.16:3040/current-user";
const BACKEND_URL =
  process.env.RAG_SECURITY_BACKEND_URL ||
  "https://127.0.0.1:5078/rag-security/analyze";
const MAX_RESPONSE_SIZE = 1024 * 1024;

function requestJson(urlValue, { method, headers, body, caPath, timeout }) {
  return new Promise((resolve, reject) => {
    let url;
    let ca;

    try {
      url = new URL(urlValue);
      if (url.protocol !== "https:") {
        throw new Error("RAG security service URLs must use HTTPS.");
      }
      ca = caPath ? fs.readFileSync(caPath) : undefined;
    } catch (error) {
      reject(error);
      return;
    }

    const request = https.request(
      {
        hostname: url.hostname,
        port: url.port || 443,
        path: `${url.pathname}${url.search}`,
        method,
        headers,
        ca,
        rejectUnauthorized: true,
        timeout,
      },
      (response) => {
        let responseBody = "";
        response.setEncoding("utf8");
        response.on("data", (chunk) => {
          responseBody += chunk;
          if (Buffer.byteLength(responseBody, "utf8") > MAX_RESPONSE_SIZE) {
            request.destroy(new Error("Service response exceeded the size limit."));
          }
        });
        response.on("end", () => {
          resolve({
            status: response.statusCode || 502,
            body: responseBody,
          });
        });
      }
    );

    request.on("error", reject);
    request.on("timeout", () => {
      request.destroy(new Error("RAG security service request timed out."));
    });
    if (body) request.write(body);
    request.end();
  });
}

function parseJson(body) {
  try {
    return JSON.parse(body);
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const proxyToken = process.env.RAG_SECURITY_PROXY_TOKEN;
  if (!proxyToken) {
    return res.status(503).json({
      error: "RAG security proxy is not configured.",
    });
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

  const authorization = req.headers.authorization || "";
  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    return res.status(401).json({
      error: "Authentication required.",
    });
  }

  let authenticatedUser;
  try {
    const authResponse = await requestJson(AUTH_URL, {
      method: "GET",
      headers: { Authorization: authorization },
      caPath: process.env.RAG_SECURITY_AUTH_CA,
      timeout: 5000,
    });

    if (authResponse.status === 401 || authResponse.status === 403) {
      return res.status(401).json({ error: "Authentication required." });
    }
    if (authResponse.status !== 200) {
      return res.status(503).json({
        error: "Authentication service is unavailable.",
      });
    }

    authenticatedUser = parseJson(authResponse.body);
  } catch (error) {
    console.error("RAG security authentication proxy failed:", error.message);
    return res.status(503).json({
      error: "Authentication service is unavailable.",
    });
  }

  const userId = Number(authenticatedUser?.userid);
  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({
      error: "Authenticated user identity is invalid.",
    });
  }

  const body = JSON.stringify({
    pipeline: pipeline.trim(),
    scope,
    time_range: timeRange,
  });
  try {
    const backendResponse = await requestJson(BACKEND_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
        "X-Rag-Security-Proxy-Token": proxyToken,
        "X-Authenticated-User-Id": String(userId),
      },
      body,
      caPath: process.env.RAG_SECURITY_BACKEND_CA,
      timeout: 30000,
    });
    const result = parseJson(backendResponse.body);
    if (!result) {
      return res.status(502).json({
        error: "RAG security backend returned an invalid response.",
      });
    }
    return res.status(backendResponse.status).json(result);
  } catch (error) {
    console.error("RAG security backend proxy failed:", error.message);
    return res.status(502).json({
      error: "RAG security analysis is unavailable.",
    });
  }
}
