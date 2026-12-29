import { NextResponse } from "next/server";
import {
  aiReplyUpdateResponseSchema,
  updateBriefRequestSchema,
} from "@/lib/validation/schemas";
import {
  BriefReadyAiError,
  callGeminiStructuredJson,
  redactSensitive,
  UPDATE_BRIEF_RESPONSE_SCHEMA,
} from "@/lib/ai/gemini-client";
import {
  buildUpdateBriefPrompt,
  UPDATE_BRIEF_SYSTEM_INSTRUCTION,
} from "@/lib/ai/prompts";
import { applyVerifiedReplyUpdate } from "@/lib/verification/reply-updater";
import type { ApiErrorResponse, UpdateBriefApiResponse } from "@/types/brief";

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

    const parsedInput = updateBriefRequestSchema.safeParse(body);
    if (!parsedInput.success) {
      const errorRes: ApiErrorResponse = {
        error:
          parsedInput.error.issues[0]?.message ??
          "Invalid brief update payload.",
        code: "VALIDATION_ERROR",
        details: parsedInput.error.issues
          .slice(0, 5)
          .map((i) => `${i.path.join(".")}: ${i.message}`)
          .join("; "),
      };
      return NextResponse.json(errorRes, { status: 400 });
    }

    const input = parsedInput.data;
    const previousReplies = input.messages.filter(
      (m) => m.role === "client_reply"
    );

    const prompt = buildUpdateBriefPrompt({
      projectName: input.projectName,
      category: input.category,
      originalMessage: input.originalMessage,
      previousReplies,
      existingSummary: input.existingSummary,
      existingRequirements: input.existingRequirements,
      existingChecklist: input.existingChecklist,
      existingQuestions: input.existingQuestions,
      clientReply: input.clientReply,
    });

    const { json, model } = await callGeminiStructuredJson({
      systemInstruction: UPDATE_BRIEF_SYSTEM_INSTRUCTION,
      prompt,
      responseSchema: UPDATE_BRIEF_RESPONSE_SCHEMA,
      operation: "update-brief",
    });

    const validatedAi = aiReplyUpdateResponseSchema.safeParse(json);
    if (!validatedAi.success) {
      const issueSummary = validatedAi.error.issues
        .slice(0, 5)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ");
      console.error("[BriefReady API] /api/update-brief schema validation failed", {
        model,
        issues: issueSummary,
      });
      const errorRes: ApiErrorResponse = {
        error:
          "Gemini returned a reply-update response that did not match the required schema, so it was safely rejected. Please retry.",
        code: "MALFORMED_AI_RESPONSE",
        details: issueSummary,
        model,
      };
      return NextResponse.json(errorRes, { status: 502 });
    }

    const { updatedProject, changeSummary, warnings } =
      applyVerifiedReplyUpdate({
        request: input,
        rawUpdate: validatedAi.data,
        modelUsed: model,
      });

    const payload: UpdateBriefApiResponse = {
      project: updatedProject,
      changeSummary,
      warnings,
    };
    return NextResponse.json(payload, { status: 200 });
  } catch (err) {
    if (err instanceof BriefReadyAiError) {
      const errorRes: ApiErrorResponse = {
        error: err.message,
        code: err.code,
        details: err.details,
        model: err.model,
      };
      return NextResponse.json(errorRes, { status: err.status });
    }

    const safeDetail = redactSensitive(
      err instanceof Error ? err.message : String(err),
      process.env.GEMINI_API_KEY
    );
    console.error("[BriefReady API] Unexpected /api/update-brief error", {
      detail: safeDetail,
    });

    const errorRes: ApiErrorResponse = {
      error: "An unexpected server error occurred while processing the client reply.",
      code: "INTERNAL_ERROR",
      details: safeDetail,
    };
    return NextResponse.json(errorRes, { status: 500 });
  }
}
