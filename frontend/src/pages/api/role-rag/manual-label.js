
import fs from "fs";
import https from "https";

const AUTH_URL =
  process.env.RAG_SECURITY_AUTH_URL ||
  "https://10.117.4.16:3040/current-user";

const BACKEND_URL =
  "https://10.117.4.16:5078/role-rag";

function requestJson(urlValue, options) {
  return new Promise((resolve, reject) => {
    const url = new URL(urlValue);

    if (url.protocol !== "https:") {
      return reject(new Error("HTTPS required"));
    }

    const ca = options.caPath
      ? fs.readFileSync(options.caPath)
      : undefined;

    const req = https.request({
      hostname: url.hostname,
      port: url.port || 443,
      path: url.pathname + url.search,
      method: options.method,
      headers: options.headers,
      ca,
      rejectUnauthorized: options.caPath ? true : false,
      timeout: 30000,
    }, (response) => {
      let body = "";

      response.setEncoding("utf8");

      response.on("data", (chunk) => {
        body += chunk;

        if (Buffer.byteLength(body) > 1048576) {
          req.destroy(
            new Error("Response size exceeded")
          );
        }
      });

      response.on("end", () => {
        resolve({
          status: response.statusCode || 502,
          body,
        });
      });
    });

    req.on("error", reject);

    req.on("timeout", () => {
      req.destroy(new Error("Request timed out"));
    });

    if (options.body) {
      req.write(options.body);
    }

    req.end();
  });
}

function parseJson(value) {
  try {
    return JSON.parse(value);
  } catch {
    return null;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({
      error: "Method not allowed",
    });
  }

  const token = process.env.RAG_SECURITY_PROXY_TOKEN;

  if (!token) {
    return res.status(503).json({
      error: "Admin labeling proxy is not configured",
    });
  }

  const authorization = req.headers.authorization || "";

  if (!/^Bearer\s+\S+$/i.test(authorization)) {
    return res.status(401).json({
      error: "Authentication required",
    });
  }

  let identity;

  try {
    const auth = await requestJson(AUTH_URL, {
      method: "GET",
      headers: {
        Authorization: authorization,
      },
      caPath: process.env.RAG_SECURITY_AUTH_CA,
    });

    if (auth.status === 401 || auth.status === 403) {
      return res.status(401).json({
        error: "Authentication required",
      });
    }

    if (auth.status !== 200) {
      return res.status(503).json({
        error: "Authentication service unavailable",
      });
    }

    identity = parseJson(auth.body);
  } catch {
    return res.status(503).json({
      error: "Authentication service unavailable",
    });
  }

  const userId = Number(identity?.userid);

  if (!Number.isSafeInteger(userId) || userId <= 0) {
    return res.status(401).json({
      error: "Invalid authenticated identity",
    });
  }

  const { document_id, chunk_id, roles } = req.body || {};

  if (
    typeof document_id !== "string" ||
    !/^[0-9a-f-]{36}$/i.test(document_id) ||
    typeof chunk_id !== "string" ||
    !Array.isArray(roles)
  ) {
    return res.status(400).json({
      error: "Invalid classification request",
    });
  }

  const body = JSON.stringify({
    chunk_id,
    roles,
  });

  try {
    const backend = await requestJson(
      BACKEND_URL +
        "/documents/" +
        encodeURIComponent(document_id) +
        "/manual-label",
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Content-Length": Buffer.byteLength(body),
          "X-Rag-Security-Proxy-Token": token,
          "X-Authenticated-User-Id": String(userId),
        },
        body,
        caPath: process.env.RAG_SECURITY_BACKEND_CA,
      }
    );

    const result = parseJson(backend.body);

    if (!result) {
      return res.status(502).json({
        error: "Invalid backend response",
      });
    }

    return res.status(backend.status).json(result);
  } catch {
    return res.status(502).json({
      error: "Admin labeling backend unavailable",
    });
  }
}
