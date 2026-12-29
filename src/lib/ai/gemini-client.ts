import { GoogleGenAI, Type, type Schema } from "@google/genai";
import {
  CHECKLIST_KEYS,
  CHECKLIST_STATUSES,
  QUESTION_PRIORITIES,
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
  type ApiErrorCode,
} from "@/types/brief";

/**
 * Default Gemini model verified against Google's live Gemini API.
 * Note: gemini-2.5-flash returns 404 NOT_FOUND for newer Google AI Studio accounts,
 * which explicitly direct callers to gemini-3.5-flash-lite.
 */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash-lite";

/**
 * Ordered fallback models attempted ONLY on transient overload (503 UNAVAILABLE),
 * timeouts, or transient network resets (e.g. fetch failed).
 * Never used to mask auth errors, invalid keys, rate limits (429), or bad user config.
 */
export const FALLBACK_GEMINI_MODELS = [
  "gemini-3.1-flash-lite",
  "gemini-3-flash-preview",
  "gemini-3.5-flash-lite",
] as const;

const PER_ATTEMPT_TIMEOUT_MS = 25_000;
const TOTAL_RETRY_BUDGET_MS = 52_000;

export class BriefReadyAiError extends Error {
  code: ApiErrorCode;
  status: number;
  details?: string;
  model?: string;
  retryable: boolean;

  constructor(params: {
    message: string;
    code: ApiErrorCode;
    status: number;
    details?: string;
    model?: string;
    retryable?: boolean;
  }) {
    super(params.message);
    this.name = "BriefReadyAiError";
    this.code = params.code;
    this.status = params.status;
    this.details = params.details;
    this.model = params.model;
    this.retryable = Boolean(params.retryable);
  }
}

export function stripMatchingQuotes(value: string): string {
  const trimmed = value.trim();
  if (
    trimmed.length >= 2 &&
    ((trimmed.startsWith('"') && trimmed.endsWith('"')) ||
      (trimmed.startsWith("'") && trimmed.endsWith("'")))
  ) {
    return trimmed.slice(1, -1).trim();
  }
  return trimmed;
}

/**
 * Redacts API keys and token-like secrets from diagnostic log strings
 * so server logs stay informative without ever leaking credentials.
 */
export function redactSensitive(text: string, apiKey?: string): string {
  let out = String(text ?? "");
  if (apiKey && apiKey.length >= 6) {
    out = out.split(apiKey).join("[REDACTED_KEY]");
  }
  out = out.replace(/AIza[0-9A-Za-z_-]{10,}/g, "[REDACTED_KEY]");
  out = out.replace(/AQ\.[0-9A-Za-z._-]{10,}/g, "[REDACTED_KEY]");
  out = out.replace(/(key=)[A-Za-z0-9._-]+/gi, "$1[REDACTED_KEY]");
  return out;
}

export function getConfiguredModel(): string {
  const raw = process.env.GEMINI_MODEL;
  if (!raw) return DEFAULT_GEMINI_MODEL;
  const cleaned = stripMatchingQuotes(raw).replace(/^models\//, "");
  return cleaned || DEFAULT_GEMINI_MODEL;
}

export function getGeminiConfig(): { apiKey: string; model: string } {
  const rawKey = process.env.GEMINI_API_KEY ?? "";
  const apiKey = stripMatchingQuotes(rawKey);
  if (!apiKey) {
    throw new BriefReadyAiError({
      code: "MISSING_API_KEY",
      status: 503,
      message:
        "GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY to your .env.local file (or Vercel environment variables) to run live AI analysis, or open the separate Bakery sample demo.",
      retryable: false,
    });
  }
  const model = getConfiguredModel();
  return { apiKey, model };
}

export function extractErrorStatus(err: unknown): number | undefined {
  if (!err || typeof err !== "object") return undefined;
  const obj = err as { status?: unknown; code?: unknown; cause?: { status?: unknown } };
  if (typeof obj.status === "number") return obj.status;
  if (typeof obj.cause?.status === "number") return obj.cause.status;
  const msg = err instanceof Error ? err.message : String(err);
  const jsonCodeMatch = /"code"\s*:\s*(\d{3})/.exec(msg);
  if (jsonCodeMatch) return Number(jsonCodeMatch[1]);
  return undefined;
}

function extractSafeErrorSummary(err: unknown, apiKey: string): string {
  const rawMessage = err instanceof Error ? err.message : String(err);
  // If Google returned a JSON error envelope, pull out its concise message field
  try {
    const parsed = JSON.parse(rawMessage) as { error?: { message?: string; status?: string } };
    if (parsed?.error?.message) {
      const prefix = parsed.error.status ? `${parsed.error.status}: ` : "";
      return redactSensitive(`${prefix}${parsed.error.message}`, apiKey).slice(0, 400);
    }
  } catch {
    // Plain text message
  }
  const cause =
    err && typeof err === "object" && "cause" in err && err.cause
      ? ` (cause: ${
          err.cause instanceof Error
            ? (err.cause as Error & { code?: string }).code ?? err.cause.message
            : String(err.cause)
        })`
      : "";
  return redactSensitive(`${rawMessage}${cause}`, apiKey).slice(0, 400);
}

/**
 * Maps raw Gemini SDK / network errors into accurate BriefReadyAiError codes,
 * HTTP status codes, and safe user-facing messages.
 */
export function classifyGeminiError(params: {
  err: unknown;
  model: string;
  apiKey?: string;
}): BriefReadyAiError {
  const { err, model, apiKey = "" } = params;
  if (err instanceof BriefReadyAiError) {
    return err;
  }

  const rawMessage = err instanceof Error ? err.message : String(err);
  const errName = err instanceof Error ? err.name : "";
  const statusCode = extractErrorStatus(err);
  const safeDetail = extractSafeErrorSummary(err, apiKey);

  // Timeout / Abort
  if (
    errName === "AbortError" ||
    errName === "TimeoutError" ||
    /timed? ?out|aborted|deadline_exceeded/i.test(rawMessage)
  ) {
    return new BriefReadyAiError({
      code: "TIMEOUT",
      status: 504,
      model,
      message: `The Gemini request to "${model}" timed out before completing. Please retry analysis (or try a shorter message).`,
      details: safeDetail,
      retryable: true,
    });
  }

  // Rate limit / Quota
  if (
    statusCode === 429 ||
    /rate[ _-]?limit|quota|resource_exhausted|too many requests/i.test(rawMessage)
  ) {
    return new BriefReadyAiError({
      code: "RATE_LIMIT",
      status: 429,
      model,
      message:
        "Gemini API rate limit or quota has been reached. Wait a moment and click Retry Analysis.",
      details: safeDetail,
      retryable: false,
    });
  }

  // Invalid / Rejected / Unauthorized API key
  if (
    statusCode === 401 ||
    statusCode === 403 ||
    /api[ _-]?key[ _-]?invalid|api_key_invalid|invalid api key|unauthenticated|permission_denied|credentials/i.test(
      rawMessage
    )
  ) {
    return new BriefReadyAiError({
      code: "INVALID_API_KEY",
      status: 401,
      model,
      message:
        "Gemini API rejected the configured GEMINI_API_KEY. Verify the key in .env.local (or Vercel environment variables) and restart the server.",
      details: safeDetail,
      retryable: false,
    });
  }

  // Model not found / deprecated / unavailable for this account
  if (
    statusCode === 404 ||
    /not[ _-]?found|no longer available|is not supported for generateContent|model .* does not exist/i.test(
      rawMessage
    )
  ) {
    return new BriefReadyAiError({
      code: "MODEL_NOT_FOUND",
      status: 404,
      model,
      message: `The configured Gemini model "${model}" is unavailable or deprecated for this API key. Set GEMINI_MODEL to "${DEFAULT_GEMINI_MODEL}" (or "gemini-3.1-flash-lite" / "gemini-3-flash-preview") in .env.local and restart the server.`,
      details: safeDetail,
      retryable: false,
    });
  }

  // Transient high-demand / unavailable / upstream 5xx
  if (
    statusCode === 503 ||
    statusCode === 502 ||
    statusCode === 500 ||
    /high demand|unavailable|overloaded/i.test(rawMessage)
  ) {
    return new BriefReadyAiError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      model,
      message: `Gemini model "${model}" is temporarily experiencing high demand. Please click Retry Analysis in a moment.`,
      details: safeDetail,
      retryable: true,
    });
  }

  // Transient network failure (e.g., Node fetch failed / reset)
  if (/fetch failed|econnreset|enotfound|etimedout|socket hang up/i.test(rawMessage)) {
    return new BriefReadyAiError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      model,
      message:
        "Could not complete the network connection to the Gemini API. Check your internet connection and click Retry Analysis.",
      details: safeDetail,
      retryable: true,
    });
  }

  // Bad request (e.g., unsupported schema/argument/payload size)
  if (statusCode === 400 || /invalid_argument/i.test(rawMessage)) {
    return new BriefReadyAiError({
      code: "AI_PROVIDER_ERROR",
      status: 400,
      model,
      message: `Gemini rejected the analysis request format for model "${model}". Check server logs for the safe diagnostic detail.`,
      details: safeDetail,
      retryable: false,
    });
  }

  return new BriefReadyAiError({
    code: "AI_PROVIDER_ERROR",
    status: 502,
    model,
    message: `Gemini API failed on model "${model}". Check server logs for details and try again.`,
    details: safeDetail,
    retryable: false,
  });
}

export const ANALYZE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    requirements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...REQUIREMENT_CATEGORIES] },
          sourceQuote: { type: Type.STRING },
          conflictingQuote: { type: Type.STRING },
          proposedStatus: { type: Type.STRING, enum: [...REQUIREMENT_STATUSES] },
          explanation: { type: Type.STRING },
        },
        required: [
          "id",
          "title",
          "description",
          "category",
          "sourceQuote",
          "proposedStatus",
          "explanation",
        ],
      },
    },
    missingChecklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          key: { type: Type.STRING, enum: [...CHECKLIST_KEYS] },
          status: { type: Type.STRING, enum: [...CHECKLIST_STATUSES] },
          notes: { type: Type.STRING },
        },
        required: ["key", "status", "notes"],
      },
    },
    vagueStatements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          quote: { type: Type.STRING },
          reason: { type: Type.STRING },
          suggestedClarification: { type: Type.STRING },
        },
        required: ["term", "quote", "reason", "suggestedClarification"],
      },
    },
    contradictions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          statementA: { type: Type.STRING },
          statementB: { type: Type.STRING },
          relatedRequirementIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["title", "description", "statementA", "statementB"],
      },
    },
    questions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          priority: { type: Type.STRING, enum: [...QUESTION_PRIORITIES] },
          reason: { type: Type.STRING },
          relatedRequirementTitle: { type: Type.STRING },
        },
        required: ["question", "priority", "reason"],
      },
    },
    readinessNotes: { type: Type.STRING },
  },
  required: [
    "summary",
    "requirements",
    "missingChecklist",
    "vagueStatements",
    "contradictions",
    "questions",
  ],
};

export const UPDATE_BRIEF_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    updatedSummary: { type: Type.STRING },
    changeOverview: { type: Type.STRING },
    requirementUpdates: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          existingId: { type: Type.STRING, nullable: true },
          changeType: {
            type: Type.STRING,
            enum: [
              "newly_confirmed",
              "newly_added",
              "newly_missing",
              "newly_conflicting",
              "assumption_updated",
              "unchanged",
            ],
          },
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          category: { type: Type.STRING, enum: [...REQUIREMENT_CATEGORIES] },
          proposedStatus: { type: Type.STRING, enum: [...REQUIREMENT_STATUSES] },
          sourceQuote: { type: Type.STRING },
          quoteSource: {
            type: Type.STRING,
            enum: ["reply", "original", "none"],
          },
          conflictingQuote: { type: Type.STRING },
          explanation: { type: Type.STRING },
        },
        required: [
          "changeType",
          "title",
          "description",
          "category",
          "proposedStatus",
          "sourceQuote",
          "quoteSource",
          "explanation",
        ],
      },
    },
    missingChecklist: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          key: { type: Type.STRING, enum: [...CHECKLIST_KEYS] },
          status: { type: Type.STRING, enum: [...CHECKLIST_STATUSES] },
          notes: { type: Type.STRING },
        },
        required: ["key", "status", "notes"],
      },
    },
    newVagueStatements: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          term: { type: Type.STRING },
          quote: { type: Type.STRING },
          reason: { type: Type.STRING },
          suggestedClarification: { type: Type.STRING },
        },
        required: ["term", "quote", "reason", "suggestedClarification"],
      },
    },
    newContradictions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          title: { type: Type.STRING },
          description: { type: Type.STRING },
          statementA: { type: Type.STRING },
          statementASource: { type: Type.STRING, enum: ["original", "reply"] },
          statementB: { type: Type.STRING },
          statementBSource: { type: Type.STRING, enum: ["original", "reply"] },
          relatedRequirementIds: {
            type: Type.ARRAY,
            items: { type: Type.STRING },
          },
        },
        required: ["title", "description", "statementA", "statementB"],
      },
    },
    updatedQuestions: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          question: { type: Type.STRING },
          priority: { type: Type.STRING, enum: [...QUESTION_PRIORITIES] },
          reason: { type: Type.STRING },
          relatedRequirementTitle: { type: Type.STRING },
        },
        required: ["question", "priority", "reason"],
      },
    },
    resolvedQuestionIds: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "updatedSummary",
    "changeOverview",
    "requirementUpdates",
    "missingChecklist",
    "newVagueStatements",
    "newContradictions",
    "updatedQuestions",
    "resolvedQuestionIds",
  ],
};

/**
 * Parses JSON strictly from a Gemini response string (stripping optional ```json fences
 * only if a model ever includes them). Throws MALFORMED_AI_RESPONSE on failure.
 */
export function parseJsonFromAiText(rawText: string | undefined | null): unknown {
  if (!rawText || typeof rawText !== "string" || !rawText.trim()) {
    throw new BriefReadyAiError({
      code: "MALFORMED_AI_RESPONSE",
      status: 502,
      message:
        "Gemini returned an empty response. Click Retry Analysis to try again.",
    });
  }

  let trimmed = rawText.trim();
  const fenceMatch = /^```(?:json)?\s*([\s\S]*?)\s*```$/i.exec(trimmed);
  if (fenceMatch) {
    trimmed = fenceMatch[1].trim();
  }

  try {
    return JSON.parse(trimmed);
  } catch (err) {
    throw new BriefReadyAiError({
      code: "MALFORMED_AI_RESPONSE",
      status: 502,
      message:
        "Gemini returned malformed JSON that could not be parsed safely. Click Retry Analysis to try again.",
      details: err instanceof Error ? err.message : String(err),
    });
  }
}

export async function callGeminiStructuredJson(params: {
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  operation?: string;
}): Promise<{ json: unknown; model: string }> {
  const { apiKey, model: primaryModel } = getGeminiConfig();
  const ai = new GoogleGenAI({ apiKey });
  const operation = params.operation ?? "generate";

  // Deduplicated candidate list: always try the configured/default model first,
  // then fall back only on transient overload / timeout / network errors.
  const modelsToTry = Array.from(
    new Set([primaryModel, ...FALLBACK_GEMINI_MODELS])
  );
  const startedAll = Date.now();
  let lastError: BriefReadyAiError | null = null;

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    const remainingMs = TOTAL_RETRY_BUDGET_MS - (Date.now() - startedAll);
    if (remainingMs < 4_000) {
      break;
    }
    const timeoutMs = Math.min(PER_ATTEMPT_TIMEOUT_MS, remainingMs);
    const attemptStart = Date.now();

    try {
      const response = await ai.models.generateContent({
        model,
        contents: params.prompt,
        config: {
          systemInstruction: params.systemInstruction,
          responseMimeType: "application/json",
          responseSchema: params.responseSchema,
          temperature: 0.1,
          abortSignal: AbortSignal.timeout(timeoutMs),
        },
      });

      const finishReason = response.candidates?.[0]?.finishReason;
      if (!response.text && finishReason && finishReason !== "STOP") {
        console.error("[BriefReady AI] Blocked/incomplete response", {
          operation,
          model,
          finishReason,
          elapsedMs: Date.now() - attemptStart,
        });
        throw new BriefReadyAiError({
          code: "MALFORMED_AI_RESPONSE",
          status: 502,
          model,
          message: `Gemini stopped before returning JSON (reason: ${finishReason}). Click Retry Analysis or review the input text.`,
          retryable: false,
        });
      }

      const json = parseJsonFromAiText(response.text);
      if (i > 0) {
        console.info("[BriefReady AI] Succeeded via fallback model", {
          operation,
          primaryModel,
          modelUsed: model,
          elapsedMs: Date.now() - attemptStart,
        });
      }
      return { json, model };
    } catch (err) {
      const classified = classifyGeminiError({ err, model, apiKey });
      classified.model = model;
      lastError = classified;

      // Safe structured server-side log — NEVER includes API key
      console.error("[BriefReady AI] Gemini call failed", {
        operation,
        model,
        attempt: i + 1,
        code: classified.code,
        status: classified.status,
        retryable: classified.retryable,
        elapsedMs: Date.now() - attemptStart,
        detail: classified.details ?? redactSensitive(classified.message, apiKey),
      });

      if (!classified.retryable) {
        throw classified;
      }
    }
  }

  throw (
    lastError ??
    new BriefReadyAiError({
      code: "SERVICE_UNAVAILABLE",
      status: 503,
      model: primaryModel,
      message:
        "All configured Gemini Flash models are temporarily busy or timed out. Please click Retry Analysis shortly.",
    })
  );
}
