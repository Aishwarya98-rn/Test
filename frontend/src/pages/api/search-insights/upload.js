import https from "https";

export const config = {
  api: {
    bodyParser: false,
  },
};

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ status: "error", error: "Method not allowed" });
  }

  const headers = {
    ...req.headers,
    host: "127.0.0.1:5078",
  };
  delete headers.connection;

  const backendRequest = https.request(
    {
      hostname: "127.0.0.1",
      port: 5078,
      path: "/multimodel_document_encrypt",
      method: "POST",
      headers,
      rejectUnauthorized: false,
      timeout: 120000,
    },
    (backendResponse) => {
      res.statusCode = backendResponse.statusCode || 502;
      const contentType = backendResponse.headers["content-type"];
      if (contentType) {
        res.setHeader("Content-Type", contentType);
      }

      backendResponse.on("error", (error) => {
        console.error("Upload backend response error:", error);
        if (!res.writableEnded) res.end();
      });

      backendResponse.pipe(res);
    }
  );

  backendRequest.setTimeout(120000, () => {
    backendRequest.destroy(new Error("Backend upload timed out."));
  });

  backendRequest.on("error", (error) => {
    console.error("Search Insights upload proxy failed:", error);
    if (!res.headersSent) {
      return res.status(502).json({
        status: "error",
        error: error.message || "Upload proxy failed.",
      });
    }
    if (!res.writableEnded) res.end();
  });

  req.pipe(backendRequest);
}
