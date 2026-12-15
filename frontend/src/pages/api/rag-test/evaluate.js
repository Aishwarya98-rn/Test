import fs from "fs";
import https from "https";

const AUTH_URL =
  process.env.RAG_SECURITY_AUTH_URL ||
  "https://10.117.4.16:3040/current-user";
const MAX_RESPONSE_SIZE = 1024 * 1024;
const ANSWER_STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "for",
  "from",
  "in",
  "is",
  "it",
  "of",
  "on",
  "or",
  "the",
  "that",
  "this",
  "to",
  "was",
  "were",
  "which",
  "who",
  "with",
]);

export const config = {
  api: {
    bodyParser: {
      sizeLimit: "5mb",
    },
  },
};

function requestJson(urlValue, { method, headers, body, caPath, timeout }) {
  return new Promise((resolve, reject) => {
    let url;
    let ca;

    try {
      url = new URL(urlValue);
      if (url.protocol !== "https:") {
        throw new Error("RAG test service URLs must use HTTPS.");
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
      request.destroy(new Error("RAG test service request timed out."));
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

function getMeaningfulAnswerWords(answer) {
  return (
    answer
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.filter((word) => word.length > 1 && !ANSWER_STOP_WORDS.has(word)) || []
  );
}

function answersMatch(expectedAnswer, actualAnswer) {
  const normalize = (answer) =>
    answer
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu)
      ?.join(" ") || "";

  if (normalize(expectedAnswer) === normalize(actualAnswer)) return true;

  const expectedWords = new Set(getMeaningfulAnswerWords(expectedAnswer));
  const actualWords = new Set(getMeaningfulAnswerWords(actualAnswer));
  if (actualWords.size < 3) return false;

  const supportedWords = [...actualWords].filter((word) =>
    expectedWords.has(word)
  ).length;
  return supportedWords / actualWords.size >= 0.8;
}

function evaluateTestCases(cases) {
  const seenIndexes = new Set();
  const results = cases.map((testCase) => {
    if (!testCase || typeof testCase !== "object" || Array.isArray(testCase)) {
      throw new Error("Each test case must be an object.");
    }

    const { index, expected_answer: expectedAnswer, actual_answer: actualAnswer } =
      testCase;
    if (!Number.isSafeInteger(index) || index < 0 || seenIndexes.has(index)) {
      throw new Error("Each test case must have a unique non-negative index.");
    }
    if (typeof expectedAnswer !== "string" || !expectedAnswer.trim()) {
      throw new Error("Each test case must include an expected answer.");
    }
    if (typeof actualAnswer !== "string") {
      throw new Error("Each test case must include an actual answer.");
    }

    seenIndexes.add(index);
    return {
      index,
      passed: answersMatch(expectedAnswer, actualAnswer),
    };
  });

  const passed = results.filter((result) => result.passed).length;
  return {
    total: results.length,
    passed,
    failed: results.length - passed,
    results,
  };
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", ["POST"]);
    return res.status(405).json({ error: "Method not allowed." });
  }

  const cases = req.body?.cases;
  if (!Array.isArray(cases) || cases.length === 0) {
    return res.status(400).json({
      error: "At least one completed test case is required.",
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
    console.error("RAG test authentication failed:", error.message);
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

  try {
    return res.status(200).json(evaluateTestCases(cases));
  } catch (error) {
    return res.status(400).json({ error: error.message });
  }
}
