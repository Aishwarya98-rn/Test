import https from "https";

export const config = {
  api: {
    bodyParser: false,
  },
};

function backendPath(req) {
  const pathParts = Array.isArray(req.query.path) ? req.query.path : [];
  const encodedPath = pathParts.map((part) => encodeURIComponent(part)).join("/");
  const query = new URLSearchParams();

  Object.entries(req.query).forEach(([key, value]) => {
    if (key === "path") return;
    if (Array.isArray(value)) {
      value.forEach((item) => query.append(key, item));
    } else if (value !== undefined) {
      query.append(key, value);
    }
  });

  const suffix = query.toString();
  return "/role-rag/" + encodedPath + (suffix ? `?${suffix}` : "");
}

export default function handler(req, res) {
  const allowedMethods = ["GET", "POST", "PUT", "DELETE"];
  if (!allowedMethods.includes(req.method)) {
    res.setHeader("Allow", allowedMethods);
    return res.status(405).json({ error: "Method not allowed" });
  }

  const headers = {
    ...req.headers,
    host: "127.0.0.1:5078",
  };
  delete headers.connection;
  delete headers["content-length"];

  const backendRequest = https.request(
    {
      hostname: "127.0.0.1",
      port: 5078,
      path: backendPath(req),
      method: req.method,
      headers,
      rejectUnauthorized: false,
      timeout: 3600000,
    },
    (backendResponse) => {
      res.statusCode = backendResponse.statusCode || 502;
      Object.entries(backendResponse.headers).forEach(([key, value]) => {
        if (value !== undefined && key.toLowerCase() !== "transfer-encoding") {
          res.setHeader(key, value);
        }
      });

      backendResponse.on("error", (error) => {
        console.error("Role-RAG backend response error:", error);
        if (!res.writableEnded) res.end();
      });

      backendResponse.pipe(res);
    }
  );

  backendRequest.setTimeout(3600000, () => {
    backendRequest.destroy(new Error("Role-RAG backend request timed out."));
  });

  backendRequest.on("error", (error) => {
    console.error("Role-RAG proxy failed:", error);
    if (!res.headersSent) {
      return res.status(502).json({ error: error.message || "Role-RAG proxy failed." });
    }
    if (!res.writableEnded) res.end();
  });

  req.pipe(backendRequest);
}
