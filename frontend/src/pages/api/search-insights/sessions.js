import https from "https";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ status: "error", error: "Method not allowed" });
  }

  let body;
  try {
    body = JSON.stringify(req.body || {});
  } catch {
    return res.status(400).json({ status: "error", error: "Invalid JSON request." });
  }

  const backendRequest = https.request(
    {
      hostname: "127.0.0.1",
      port: 5078,
      path: "/search_insights_sessions",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Content-Length": Buffer.byteLength(body),
      },
      rejectUnauthorized: false,
      timeout: 120000,
    },
    (backendResponse) => {
      let responseBody = "";
      backendResponse.setEncoding("utf8");
      backendResponse.on("data", (chunk) => {
        responseBody += chunk;
      });
      backendResponse.on("end", () => {
        const status = backendResponse.statusCode || 502;
        try {
          return res.status(status).json(JSON.parse(responseBody));
        } catch {
          return res.status(status).json({
            status: status < 400 ? "success" : "error",
            error: status >= 400 ? responseBody || "Invalid backend response" : undefined,
            message: status < 400 ? responseBody : undefined,
          });
        }
      });
    }
  );

  backendRequest.setTimeout(120000, () => {
    backendRequest.destroy(new Error("Search Insights session request timed out."));
  });

  backendRequest.on("error", (error) => {
    console.error("Search Insights session proxy failed:", error);
    return res.status(502).json({
      status: "error",
      error: error.message || "Session proxy failed.",
    });
  });

  backendRequest.write(body);
  backendRequest.end();
}
