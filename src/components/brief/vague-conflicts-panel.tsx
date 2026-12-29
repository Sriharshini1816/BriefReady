"use client";

import { AlertTriangle, CheckCircle2, Sparkles } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { ContradictionItem, VagueStatement } from "@/types/brief";

interface VagueConflictsPanelProps {
  vagueStatements: VagueStatement[];
  contradictions: ContradictionItem[];
  onToggleContradictionResolved: (id: string) => void;
}

export function VagueConflictsPanel({
  vagueStatements,
  contradictions,
  onToggleContradictionResolved,
}: VagueConflictsPanelProps) {
  return (
    <div className="space-y-6">
      {/* Contradictions */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <AlertTriangle className="h-5 w-5 text-violet-700" />
            Contradictions ({contradictions.length})
          </CardTitle>
          <CardDescription>
            Conflicting statements detected within the client message or across
            replies. Any open contradiction blocks project readiness.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {contradictions.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d9d6ea] bg-[#faf9fd] py-8 px-4 text-center text-sm text-[#52607a]">
              No contradictions detected in the client&apos;s statements so far.
            </div>
          ) : (
            contradictions.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-violet-200 bg-violet-50/40 p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          c.resolutionStatus === "resolved"
                            ? "confirmed"
                            : "conflicting"
                        }
                      >
                        {c.resolutionStatus === "resolved"
                          ? "Resolved"
                          : "Open conflict"}
                      </Badge>
                      <h4 className="font-bold text-sm text-[#0f172a]">
                        {c.title}
                      </h4>
                    </div>
                    <p className="mt-1 text-xs text-[#475569]">
                      {c.description}
                    </p>
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => onToggleContradictionResolved(c.id)}
                  >
                    {c.resolutionStatus === "resolved"
                      ? "Reopen"
                      : "Mark Resolved"}
                  </Button>
                </div>

                <div className="grid gap-3 sm:grid-cols-2 text-xs">
                  <div className="rounded-lg border border-violet-200 bg-white p-3">
                    <div className="mb-1 font-semibold text-violet-900">
                      Statement A{" "}
                      {c.verifiedA ? "(quote verified)" : "(unverified)"}
                    </div>
                    <blockquote className="italic text-[#334155]">
                      “{c.statementA}”
                    </blockquote>
                  </div>
                  <div className="rounded-lg border border-violet-200 bg-white p-3">
                    <div className="mb-1 font-semibold text-violet-900">
                      Statement B{" "}
                      {c.verifiedB ? "(quote verified)" : "(unverified)"}
                    </div>
                    <blockquote className="italic text-[#334155]">
                      “{c.statementB}”
                    </blockquote>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      {/* Vague Statements */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Sparkles className="h-5 w-5 text-[#4f46e5]" />
            Vague &amp; Subjective Phrases ({vagueStatements.length})
          </CardTitle>
          <CardDescription>
            Words like “premium”, “modern”, “attractive”, “user-friendly”,
            “fast”, or “professional” mean different things to different people.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-3">
          {vagueStatements.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d9d6ea] bg-[#faf9fd] py-8 px-4 text-center text-sm text-[#52607a]">
              No vague subjective words flagged.
            </div>
          ) : (
            vagueStatements.map((v) => (
              <div
                key={v.id}
                className="rounded-xl border border-[#e4e2f0] bg-[#faf9fd] p-4 space-y-2"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <Badge variant="default">“{v.term}”</Badge>
                  {v.verified && (
                    <Badge variant="confirmed" className="text-[11px]">
                      <CheckCircle2 className="h-3 w-3" />
                      Found in message
                    </Badge>
                  )}
                  <Badge variant="secondary" className="text-[11px]">
                    Detected by {v.detectedBy === "rule" ? "rule check" : v.detectedBy}
                  </Badge>
                </div>
                <blockquote className="rounded-lg border border-[#e4e2f0] bg-white px-3 py-2 text-xs italic text-[#334155]">
                  “{v.quote}”
                </blockquote>
                <p className="text-xs text-[#475569] leading-relaxed">
                  <span className="font-semibold text-[#0f172a]">
                    Why it needs clarification:
                  </span>{" "}
                  {v.reason}
                </p>
                <p className="text-xs text-[#3730a3] font-medium">
                  Suggested follow-up: {v.suggestedClarification}
                </p>
              </div>
            ))
          )}
        </CardContent>
      </Card>
    </div>
  );
}
