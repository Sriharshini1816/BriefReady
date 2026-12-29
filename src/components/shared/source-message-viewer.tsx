"use client";

import { useEffect, useRef } from "react";
import { MessageSquareQuote, X, CheckCircle2, Sparkles } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { findExactQuoteInText } from "@/lib/verification/quote-verifier";
import { formatDateTime } from "@/lib/utils";
import type { ClientMessage, VagueStatement } from "@/types/brief";

interface SourceMessageViewerProps {
  messages: ClientMessage[];
  activeQuote: string | null;
  activeMessageId: string | null;
  activeTitle: string | null;
  vagueStatements: VagueStatement[];
  onClearHighlight: () => void;
}

function renderHighlightedText(
  content: string,
  activeQuote: string | null,
  vagueTerms: VagueStatement[]
): React.ReactNode {
  if (activeQuote) {
    const match = findExactQuoteInText(content, activeQuote);
    if (match.found) {
      return (
        <>
          {content.slice(0, match.matchedStart)}
          <mark
            data-testid="active-quote-highlight"
            className="quote-highlight-active font-medium"
          >
            {content.slice(match.matchedStart, match.matchedEnd)}
          </mark>
          {content.slice(match.matchedEnd)}
        </>
      );
    }
  }

  // Subtle underline highlighting for verified vague terms when no specific quote is active
  if (vagueTerms.length === 0) return content;

  const ranges: Array<{ start: number; end: number; term: string }> = [];
  for (const v of vagueTerms) {
    const m = findExactQuoteInText(content, v.term);
    if (m.found) {
      ranges.push({ start: m.matchedStart, end: m.matchedEnd, term: v.term });
    }
  }
  ranges.sort((a, b) => a.start - b.start);

  const nonOverlapping: typeof ranges = [];
  for (const r of ranges) {
    const last = nonOverlapping[nonOverlapping.length - 1];
    if (!last || r.start >= last.end) {
      nonOverlapping.push(r);
    }
  }

  if (nonOverlapping.length === 0) return content;

  const parts: React.ReactNode[] = [];
  let cursor = 0;
  nonOverlapping.forEach((r, idx) => {
    if (r.start > cursor) {
      parts.push(content.slice(cursor, r.start));
    }
    parts.push(
      <span
        key={`${r.start}-${idx}`}
        className="quote-highlight-vague"
        title={`Vague term flagged: "${r.term}"`}
      >
        {content.slice(r.start, r.end)}
      </span>
    );
    cursor = r.end;
  });
  if (cursor < content.length) {
    parts.push(content.slice(cursor));
  }
  return parts;
}

export function SourceMessageViewer({
  messages,
  activeQuote,
  activeMessageId,
  activeTitle,
  vagueStatements,
  onClearHighlight,
}: SourceMessageViewerProps) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!activeQuote || !containerRef.current) return;
    const markEl = containerRef.current.querySelector(
      '[data-testid="active-quote-highlight"]'
    );
    if (markEl) {
      markEl.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeQuote, activeMessageId]);

  return (
    <Card className="lg:sticky lg:top-20" ref={containerRef}>
      <CardHeader className="pb-3">
        <div className="flex items-start justify-between gap-2">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <MessageSquareQuote className="h-4 w-4 text-[#4f46e5]" />
              Client Source Evidence
            </CardTitle>
            <p className="mt-1 text-xs text-[#52607a]">
              Click any Confirmed requirement to highlight its exact verbatim
              quote below.
            </p>
          </div>
          {activeQuote && (
            <Button
              variant="ghost"
              size="sm"
              className="h-7 px-2 text-xs"
              onClick={onClearHighlight}
            >
              <X className="h-3.5 w-3.5" />
              Clear
            </Button>
          )}
        </div>
        {activeQuote && (
          <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
            <div className="flex items-center gap-1.5 font-semibold">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
              Highlighting quote for: {activeTitle ?? "Selected requirement"}
            </div>
            <p className="mt-1 italic text-[#334155]">“{activeQuote}”</p>
          </div>
        )}
      </CardHeader>

      <CardContent className="space-y-4 max-h-[62vh] overflow-y-auto pr-2">
        {messages.map((msg) => {
          const isTargetMsg =
            activeQuote &&
            (activeMessageId === msg.id ||
              (!activeMessageId && msg.id === "original") ||
              findExactQuoteInText(msg.content, activeQuote).found);
          const msgVague = vagueStatements.filter(
            (v) => v.sourceMessageId === msg.id
          );

          return (
            <div
              key={msg.id}
              className={`rounded-xl border p-4 transition-colors ${
                isTargetMsg
                  ? "border-amber-300 bg-amber-50/30"
                  : "border-[#e4e2f0] bg-[#faf9fd]"
              }`}
            >
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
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
                {renderHighlightedText(
                  msg.content,
                  isTargetMsg ? activeQuote : null,
                  msgVague
                )}
              </p>
            </div>
          );
        })}

        {vagueStatements.length > 0 && !activeQuote && (
          <div className="flex items-center gap-2 rounded-lg bg-[#f3f1fb] px-3 py-2 text-[11px] text-[#4338ca]">
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>
              Dotted lavender underlines mark flagged vague phrases that need
              concrete clarification.
            </span>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
