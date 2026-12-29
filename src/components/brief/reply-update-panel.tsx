"use client";

import { useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  GitCompareArrows,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  ShieldCheck,
  Wand2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { BAKERY_EXAMPLE_REPLY } from "@/lib/ai/demo-data";
import { formatDateTime } from "@/lib/utils";
import type {
  ApiErrorCode,
  ApiErrorResponse,
  BriefProject,
  ReplyChangeSummary,
  UpdateBriefApiResponse,
} from "@/types/brief";

const REPLY_ERROR_LABELS: Record<ApiErrorCode | "NETWORK_ERROR", string> = {
  MISSING_API_KEY: "Gemini API Key Required",
  INVALID_API_KEY: "Invalid Gemini API Key",
  MODEL_NOT_FOUND: "Gemini Model Unavailable",
  VALIDATION_ERROR: "Invalid Reply Input",
  MALFORMED_AI_RESPONSE: "Malformed AI Response",
  RATE_LIMIT: "Rate Limit / Quota Reached",
  TIMEOUT: "Request Timed Out",
  SERVICE_UNAVAILABLE: "Gemini Service Temporarily Busy",
  AI_PROVIDER_ERROR: "Gemini Provider Error",
  INTERNAL_ERROR: "Unexpected Server Error",
  NETWORK_ERROR: "Connection Error",
};

interface ReplyUpdatePanelProps {
  project: BriefProject;
  onProjectUpdated: (next: BriefProject, summary: ReplyChangeSummary) => void;
}

export function ReplyUpdatePanel({
  project,
  onProjectUpdated,
}: ReplyUpdatePanelProps) {
  const [replyText, setReplyText] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: ApiErrorCode | "NETWORK_ERROR";
    httpStatus?: number;
  } | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [latestSummary, setLatestSummary] = useState<ReplyChangeSummary | null>(
    null
  );

  const runReplyUpdate = async () => {
    setErrorState(null);
    setWarnings([]);

    if (replyText.trim().length < 3) {
      setErrorState({
        code: "VALIDATION_ERROR",
        message: "Please paste the client's latest reply first.",
      });
      return;
    }

    setIsUpdating(true);
    try {
      const response = await fetch("/api/update-brief", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: project.name,
          clientName: project.clientName,
          category: project.category,
          originalMessage: project.originalMessage,
          messages: project.messages,
          existingSummary: project.summary,
          existingRequirements: project.requirements,
          existingChecklist: project.missingChecklist,
          existingVagueStatements: project.vagueStatements,
          existingContradictions: project.contradictions,
          existingQuestions: project.questions,
          clientReply: replyText.trim(),
        }),
      });

      let data: unknown = null;
      try {
        data = await response.json();
      } catch {
        data = null;
      }

      if (!response.ok) {
        const apiErr = (data ?? {}) as Partial<ApiErrorResponse>;
        setErrorState({
          code: apiErr.code ?? "AI_PROVIDER_ERROR",
          httpStatus: response.status,
          message:
            apiErr.error || "Unable to analyze the client reply right now.",
        });
        return;
      }

      const ok = data as UpdateBriefApiResponse;
      // Preserve the existing project ID & prior change history while appending the new entry!
      const merged: BriefProject = {
        ...ok.project,
        id: project.id,
        createdAt: project.createdAt,
        changeHistory: [...ok.project.changeHistory, ...project.changeHistory],
      };

      setLatestSummary(ok.changeSummary);
      setWarnings(ok.warnings);
      setReplyText("");
      onProjectUpdated(merged, ok.changeSummary);
    } catch {
      setErrorState({
        code: "NETWORK_ERROR",
        message:
          "Network error while contacting /api/update-brief. Please try again. Your reply text has been preserved.",
      });
    } finally {
      setIsUpdating(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runReplyUpdate();
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageSquarePlus className="h-5 w-5 text-[#4f46e5]" />
                Update Brief With Client Reply
              </CardTitle>
              <CardDescription className="mt-1">
                Paste the client&apos;s latest email or chat response. BriefReady
                preserves the original message and only promotes items to
                <strong> Confirmed</strong> if the <em>new reply</em> explicitly
                supports them verbatim.
              </CardDescription>
            </div>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => setReplyText(BAKERY_EXAMPLE_REPLY)}
            >
              <Wand2 className="h-3.5 w-3.5" />
              Sample Bakery Reply
            </Button>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-4">
            <Textarea
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              rows={5}
              placeholder="Paste the client's reply here (e.g., answers about payment, delivery, pages, deadline, budget, or changed requirements)..."
            />

            {errorState && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-900"
              >
                <AlertCircle className="h-4 w-4 text-rose-600 shrink-0 mt-0.5" />
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-bold">
                      {errorState.code
                        ? REPLY_ERROR_LABELS[errorState.code]
                        : "Reply Update Failed"}
                    </p>
                    {errorState.httpStatus && (
                      <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-800">
                        HTTP {errorState.httpStatus}
                      </span>
                    )}
                  </div>
                  <p className="leading-relaxed">{errorState.message}</p>
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={isUpdating}
                    onClick={() => void runReplyUpdate()}
                    className="border-rose-300 bg-white text-rose-800 hover:bg-rose-100"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Retry Update
                  </Button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="flex items-center gap-1.5 text-xs text-[#64748b]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4f46e5]" />
                Original message stays immutable. Quotes checked strictly against
                the new reply for newly confirmed items.
              </p>
              <Button type="submit" disabled={isUpdating}>
                {isUpdating ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Reconciling Reply...
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    Analyze &amp; Update Brief
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {warnings.length > 0 && (
        <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5 text-xs text-amber-950">
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="h-4 w-4 text-amber-700" />
            Verification Guardrail Warnings
          </div>
          <ul className="list-disc pl-5 space-y-1">
            {warnings.map((w, idx) => (
              <li key={idx}>{w}</li>
            ))}
          </ul>
        </div>
      )}

      {latestSummary && (
        <Card className="border-indigo-200 bg-indigo-50/30">
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <GitCompareArrows className="h-4 w-4 text-[#4f46e5]" />
              Latest Reply Change Summary
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center">
              <div className="rounded-lg border border-emerald-200 bg-white p-2.5">
                <div className="text-xl font-extrabold text-emerald-700">
                  {latestSummary.newlyConfirmed.length}
                </div>
                <div className="text-[11px] font-semibold text-emerald-800">
                  Newly confirmed
                </div>
              </div>
              <div className="rounded-lg border border-indigo-200 bg-white p-2.5">
                <div className="text-xl font-extrabold text-[#4f46e5]">
                  {latestSummary.newlyAdded.length}
                </div>
                <div className="text-[11px] font-semibold text-[#3730a3]">
                  Newly added
                </div>
              </div>
              <div className="rounded-lg border border-rose-200 bg-white p-2.5">
                <div className="text-xl font-extrabold text-rose-700">
                  {latestSummary.newlyMissing.length}
                </div>
                <div className="text-[11px] font-semibold text-rose-800">
                  Newly missing
                </div>
              </div>
              <div className="rounded-lg border border-violet-200 bg-white p-2.5">
                <div className="text-xl font-extrabold text-violet-800">
                  {latestSummary.newlyConflicting.length}
                </div>
                <div className="text-[11px] font-semibold text-violet-900">
                  Newly conflicting
                </div>
              </div>
              <div className="rounded-lg border border-[#e4e2f0] bg-white p-2.5">
                <div className="text-xl font-extrabold text-[#334155]">
                  {latestSummary.unchangedCount}
                </div>
                <div className="text-[11px] font-semibold text-[#52607a]">
                  Unchanged
                </div>
              </div>
            </div>

            {latestSummary.newlyConfirmed.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-emerald-800 flex items-center gap-1">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Newly Confirmed from Reply
                </p>
                {latestSummary.newlyConfirmed.map((item) => (
                  <div
                    key={item.requirementId}
                    className="rounded-lg border border-emerald-200 bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-[#0f172a]">
                      {item.title}
                    </span>
                    {item.sourceQuote && (
                      <span className="block mt-0.5 italic text-emerald-800">
                        “{item.sourceQuote}”
                      </span>
                    )}
                  </div>
                ))}
              </div>
            )}

            {latestSummary.newlyConflicting.length > 0 && (
              <div className="space-y-1.5">
                <p className="text-xs font-bold text-violet-900 flex items-center gap-1">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  New Contradictions Detected
                </p>
                {latestSummary.newlyConflicting.map((item) => (
                  <div
                    key={item.requirementId}
                    className="rounded-lg border border-violet-200 bg-white px-3 py-2 text-xs"
                  >
                    <span className="font-bold text-[#0f172a]">
                      {item.title}
                    </span>
                    <span className="block mt-0.5 text-violet-900">
                      {item.detail}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      {/* Conversation Thread */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">
            Client Conversation History ({project.messages.length})
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          {project.messages.map((msg) => (
            <div
              key={msg.id}
              className="rounded-xl border border-[#e4e2f0] bg-[#faf9fd] p-4"
            >
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <Badge
                  variant={
                    msg.role === "client_original" ? "default" : "secondary"
                  }
                >
                  {msg.label}
                </Badge>
                <span className="text-[11px] text-[#64748b]">
                  {formatDateTime(msg.timestamp)}
                </span>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed text-[#1e293b]">
                {msg.content}
              </p>
            </div>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
