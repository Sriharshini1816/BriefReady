"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  Eraser,
  FlaskConical,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Sparkles,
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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  PROJECT_CATEGORIES,
  type AnalyzeApiResponse,
  type ApiErrorCode,
  type ApiErrorResponse,
  type ProjectCategory,
} from "@/types/brief";

const ERROR_CATEGORY_LABELS: Record<ApiErrorCode | "NETWORK_ERROR", string> = {
  MISSING_API_KEY: "Gemini API Key Required",
  INVALID_API_KEY: "Invalid Gemini API Key",
  MODEL_NOT_FOUND: "Gemini Model Unavailable",
  VALIDATION_ERROR: "Invalid Input",
  MALFORMED_AI_RESPONSE: "Malformed AI Response",
  RATE_LIMIT: "Rate Limit / Quota Reached",
  TIMEOUT: "Request Timed Out",
  SERVICE_UNAVAILABLE: "Gemini Service Temporarily Busy",
  AI_PROVIDER_ERROR: "Gemini Provider Error",
  INTERNAL_ERROR: "Unexpected Server Error",
  NETWORK_ERROR: "Connection Error",
};
import {
  BAKERY_EXAMPLE_INPUT,
  createBakeryDemoProject,
} from "@/lib/ai/demo-data";
import { upsertProject } from "@/lib/storage/projects";

export function NewBriefClient() {
  const router = useRouter();
  const [projectName, setProjectName] = useState("");
  const [clientName, setClientName] = useState("");
  const [category, setCategory] = useState<ProjectCategory>("Website");
  const [originalMessage, setOriginalMessage] = useState("");

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [errorState, setErrorState] = useState<{
    message: string;
    code?: ApiErrorCode | "NETWORK_ERROR";
    httpStatus?: number;
    model?: string;
    canUseDemo?: boolean;
  } | null>(null);
  const [aiStatus, setAiStatus] = useState<{
    checked: boolean;
    configured: boolean;
    model: string | null;
  }>({ checked: false, configured: false, model: null });

  useEffect(() => {
    fetch("/api/status")
      .then((r) => r.json())
      .then((d: { geminiConfigured?: boolean; model?: string | null }) => {
        setAiStatus({
          checked: true,
          configured: Boolean(d.geminiConfigured),
          model: d.model ?? null,
        });
      })
      .catch(() => {
        setAiStatus({ checked: true, configured: false, model: null });
      });
  }, []);

  const handleLoadExample = () => {
    setProjectName(BAKERY_EXAMPLE_INPUT.projectName);
    setClientName(BAKERY_EXAMPLE_INPUT.clientName);
    setCategory(BAKERY_EXAMPLE_INPUT.category);
    setOriginalMessage(BAKERY_EXAMPLE_INPUT.originalMessage);
    setErrorState(null);
  };

  const handleClear = () => {
    setProjectName("");
    setClientName("");
    setCategory("Website");
    setOriginalMessage("");
    setErrorState(null);
  };

  const handleOpenSampleDemo = () => {
    const demo = createBakeryDemoProject();
    upsertProject(demo);
    router.push(`/brief/${demo.id}`);
  };

  const runAnalysis = async () => {
    setErrorState(null);

    if (projectName.trim().length < 2) {
      setErrorState({
        code: "VALIDATION_ERROR",
        message: "Please enter a project name (at least 2 characters).",
      });
      return;
    }
    if (originalMessage.trim().length < 10) {
      setErrorState({
        code: "VALIDATION_ERROR",
        message:
          "Please paste the client's message (at least 10 characters) before analyzing.",
      });
      return;
    }

    setIsAnalyzing(true);
    try {
      const response = await fetch("/api/analyze", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          projectName: projectName.trim(),
          clientName: clientName.trim(),
          category,
          originalMessage,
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
          message:
            apiErr.error ||
            `Server returned HTTP ${response.status} while analyzing the message.`,
          code: apiErr.code ?? "AI_PROVIDER_ERROR",
          httpStatus: response.status,
          model: apiErr.model,
          canUseDemo: Boolean(apiErr.canUseDemo),
        });
        return;
      }

      const ok = data as AnalyzeApiResponse;
      upsertProject(ok.project);
      router.push(`/brief/${ok.project.id}`);
    } catch {
      setErrorState({
        code: "NETWORK_ERROR",
        message:
          "Could not reach the analysis API. Check that the server is running and try again. Your project name and client message have been preserved.",
        canUseDemo: true,
      });
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await runAnalysis();
  };

  const charCount = originalMessage.length;
  const maxChars = 25000;

  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-6">
        <Link
          href="/dashboard"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52607a] hover:text-[#4f46e5] transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Dashboard
        </Link>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-[#0f172a]">
          Create a New Project Brief
        </h1>
        <p className="mt-1.5 text-sm text-[#52607a]">
          Paste the raw client email, WhatsApp note, or chat message exactly as
          received. BriefReady preserves every word and verifies every confirmed
          quote.
        </p>
      </div>

      {/* Live API Key Configuration Notice */}
      {aiStatus.checked && !aiStatus.configured && (
        <div
          role="alert"
          className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
            <div className="flex gap-3">
              <AlertCircle className="h-5 w-5 text-amber-700 shrink-0 mt-0.5" />
              <div>
                <p className="font-bold">
                  Live Gemini AI is not configured on this server
                </p>
                <p className="mt-1 text-xs leading-relaxed text-amber-900">
                  <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">
                    GEMINI_API_KEY
                  </code>{" "}
                  is missing from environment variables. Real AI extraction will
                  return a configuration error rather than fabricating results.
                  You can still explore the complete workspace immediately using
                  our clearly labeled sample Bakery brief.
                </p>
              </div>
            </div>
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="shrink-0 border-amber-300 bg-white text-amber-900 hover:bg-amber-100"
              onClick={handleOpenSampleDemo}
            >
              <FlaskConical className="h-4 w-4" />
              Open Sample Demo
            </Button>
          </div>
        </div>
      )}

      {aiStatus.checked && aiStatus.configured && (
        <div className="mb-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          <Sparkles className="h-4 w-4 shrink-0" />
          Live Gemini API connected ({aiStatus.model}). Server-side extraction +
          deterministic quote verification enabled.
        </div>
      )}

      <Card>
        <CardHeader className="pb-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <CardTitle>Client Message Input</CardTitle>
              <CardDescription>
                Fill in the project context and paste the unedited message.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={handleLoadExample}
              >
                <Wand2 className="h-3.5 w-3.5" />
                Example Message
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={handleClear}
              >
                <Eraser className="h-3.5 w-3.5" />
                Clear Input
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="project-name">
                  Project Name <span className="text-rose-600">*</span>
                </Label>
                <Input
                  id="project-name"
                  placeholder="e.g., Diwali Bakery Cake Ordering Website"
                  value={projectName}
                  onChange={(e) => setProjectName(e.target.value)}
                  maxLength={120}
                  required
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="client-name">
                  Client Name{" "}
                  <span className="font-normal text-[#64748b]">(optional)</span>
                </Label>
                <Input
                  id="client-name"
                  placeholder="e.g., Ananya's Artisan Bakery"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  maxLength={100}
                />
              </div>
            </div>

            <div className="space-y-2 sm:max-w-xs">
              <Label htmlFor="project-category">Project Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as ProjectCategory)}
              >
                <SelectTrigger id="project-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {PROJECT_CATEGORIES.map((cat) => (
                    <SelectItem key={cat} value={cat}>
                      {cat}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <Label htmlFor="client-message">
                  Original Client Message{" "}
                  <span className="text-rose-600">*</span>
                </Label>
                <span
                  className={`text-xs font-medium tabular-nums ${
                    charCount > maxChars * 0.9
                      ? "text-rose-600"
                      : "text-[#64748b]"
                  }`}
                >
                  {charCount.toLocaleString()} / {maxChars.toLocaleString()}{" "}
                  characters
                </span>
              </div>
              <Textarea
                id="client-message"
                value={originalMessage}
                onChange={(e) => setOriginalMessage(e.target.value)}
                maxLength={maxChars}
                rows={10}
                placeholder="Paste the client's original email, Slack message, or WhatsApp request here..."
                className="min-h-[220px] resize-y text-sm leading-relaxed"
                required
              />
              <p className="flex items-center gap-1.5 text-xs text-[#64748b]">
                <ShieldCheck className="h-3.5 w-3.5 text-[#4f46e5] shrink-0" />
                Your pasted message is preserved verbatim. Confirmed items must
                pass deterministic substring verification against this exact text.
              </p>
            </div>

            {errorState && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-900"
              >
                <div className="flex gap-2.5">
                  <AlertCircle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                  <div className="space-y-2.5 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold">
                        {errorState.code
                          ? ERROR_CATEGORY_LABELS[errorState.code]
                          : "Analysis Failed"}
                      </p>
                      {errorState.httpStatus && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] font-semibold text-rose-800">
                          HTTP {errorState.httpStatus}
                        </span>
                      )}
                      {errorState.model && (
                        <span className="rounded bg-rose-100 px-1.5 py-0.5 font-mono text-[11px] text-rose-800">
                          {errorState.model}
                        </span>
                      )}
                    </div>
                    <p className="text-xs leading-relaxed text-rose-800">
                      {errorState.message}
                    </p>
                    <p className="text-[11px] text-rose-700">
                      Your project name and original client message are still
                      preserved above. No demo data was substituted for your
                      request.
                    </p>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Button
                        type="button"
                        size="sm"
                        disabled={isAnalyzing}
                        onClick={() => void runAnalysis()}
                      >
                        {isAnalyzing ? (
                          <>
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            Retrying...
                          </>
                        ) : (
                          <>
                            <RotateCcw className="h-3.5 w-3.5" />
                            Retry Analysis
                          </>
                        )}
                      </Button>
                      {errorState.canUseDemo && (
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          className="border-rose-300 bg-white text-rose-800 hover:bg-rose-100"
                          onClick={handleOpenSampleDemo}
                        >
                          <FlaskConical className="h-3.5 w-3.5" />
                          Open Separate Bakery Sample Demo
                        </Button>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:items-center sm:justify-between border-t border-[#efedf7]">
              <Button
                type="button"
                variant="outline"
                onClick={handleOpenSampleDemo}
                disabled={isAnalyzing}
              >
                <FlaskConical className="h-4 w-4 text-[#4f46e5]" />
                Try Bakery Demo (No API Key)
              </Button>
              <Button type="submit" size="lg" disabled={isAnalyzing}>
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Analyzing &amp; Verifying Quotes...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Analyze Requirements
                  </>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </main>
  );
}
