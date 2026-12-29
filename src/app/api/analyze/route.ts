import { NextResponse } from "next/server";
import {
  aiAnalysisResponseSchema,
  analyzeRequestSchema,
} from "@/lib/validation/schemas";
import {
  ANALYZE_RESPONSE_SCHEMA,
  BriefReadyAiError,
  callGeminiStructuredJson,
  redactSensitive,
} from "@/lib/ai/gemini-client";
import {
  ANALYZE_SYSTEM_INSTRUCTION,
  buildAnalyzePrompt,
} from "@/lib/ai/prompts";
import { buildVerifiedProjectFromAnalysis } from "@/lib/verification/pipeline";
import type { AnalyzeApiResponse, ApiErrorResponse } from "@/types/brief";

export const runtime = "nodejs";
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      const errorRes: ApiErrorResponse = {
        error: "Request body must be valid JSON.",
        code: "VALIDATION_ERROR",
      };
      return NextResponse.json(errorRes, { status: 400 });
    }

    const parsedInput = analyzeRequestSchema.safeParse(body);
    if (!parsedInput.success) {
      const errorRes: ApiErrorResponse = {
        error:
          parsedInput.error.issues[0]?.message ??
          "Please review the form fields and try again.",
        code: "VALIDATION_ERROR",
        details: parsedInput.error.issues
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      };
      return NextResponse.json(errorRes, { status: 400 });
    }

    const input = parsedInput.data;
    const prompt = buildAnalyzePrompt({
      projectName: input.projectName,
      clientName: input.clientName,
      category: input.category,
      originalMessage: input.originalMessage,
    });

    const { json, model } = await callGeminiStructuredJson({
      systemInstruction: ANALYZE_SYSTEM_INSTRUCTION,
      prompt,
      responseSchema: ANALYZE_RESPONSE_SCHEMA,
      operation: "analyze",
    });

    const validatedAi = aiAnalysisResponseSchema.safeParse(json);
    if (!validatedAi.success) {
      const issueSummary = validatedAi.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      console.error("[BriefReady API] /api/analyze schema validation failed", {
        model,
        issues: issueSummary,
      });
      const errorRes: ApiErrorResponse = {
        error:
          "Gemini returned a response that did not match the required project brief schema, so it was safely rejected. Click Retry Analysis to try again.",
        code: "MALFORMED_AI_RESPONSE",
        details: issueSummary,
        model,
        canUseDemo: true,
      };
      return NextResponse.json(errorRes, { status: 502 });
    }

    // Deterministic verification happens here — NEVER trusting AI's status directly!
    const { project, warnings } = buildVerifiedProjectFromAnalysis({
      projectName: input.projectName,
      clientName: input.clientName,
      category: input.category,
      originalMessage: input.originalMessage,
      raw: validatedAi.data,
      dataSource: "ai",
      modelUsed: model,
    });

    const payload: AnalyzeApiResponse = { project, warnings };
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    if (err instanceof BriefReadyAiError) {
      const errorRes: ApiErrorResponse = {
        error: err.message,
        code: err.code,
        details: err.details,
        model: err.model,
        canUseDemo:
          err.code === "MISSING_API_KEY" ||
          err.code === "INVALID_API_KEY" ||
          err.code === "MODEL_NOT_FOUND" ||
          err.code === "RATE_LIMIT" ||
          err.code === "TIMEOUT" ||
          err.code === "SERVICE_UNAVAILABLE" ||
          err.code === "AI_PROVIDER_ERROR",
      };
      return NextResponse.json(errorRes, { status: err.status });
    }

    const safeDetail = redactSensitive(
      err instanceof Error ? err.message : String(err),
      process.env.GEMINI_API_KEY
    );
    console.error("[BriefReady API] Unexpected /api/analyze error", {
      detail: safeDetail,
    });

    const errorRes: ApiErrorResponse = {
      error: "An unexpected server error occurred while analyzing the message.",
      code: "INTERNAL_ERROR",
      details: safeDetail,
      canUseDemo: true,
    };
    return NextResponse.json(errorRes, { status: 500 });
  }
}
