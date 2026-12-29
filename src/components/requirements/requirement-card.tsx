"use client";

import {
  AlertTriangle,
  CheckCircle2,
  Highlighter,
  Pencil,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { RequirementStatusBadge } from "@/components/shared/status-badge";
import { cn } from "@/lib/utils";
import type { RequirementItem } from "@/types/brief";

interface RequirementCardProps {
  requirement: RequirementItem;
  isHighlighted: boolean;
  onHighlightQuote: (requirement: RequirementItem) => void;
  onEdit: (requirement: RequirementItem) => void;
  onDelete: (requirement: RequirementItem) => void;
}

const ACCENT_BORDER: Record<RequirementItem["status"], string> = {
  CONFIRMED: "border-l-emerald-500",
  ASSUMED: "border-l-amber-500",
  MISSING: "border-l-rose-500",
  CONFLICTING: "border-l-violet-600",
};

export function RequirementCard({
  requirement,
  isHighlighted,
  onHighlightQuote,
  onEdit,
  onDelete,
}: RequirementCardProps) {
  const canHighlight =
    Boolean(requirement.sourceQuote) &&
    (requirement.verification.passed || requirement.status === "CONFIRMED");

  return (
    <Card
      onClick={() => {
        if (requirement.status === "CONFIRMED" && requirement.sourceQuote) {
          onHighlightQuote(requirement);
        }
      }}
      className={cn(
        "border-l-4 transition-all",
        ACCENT_BORDER[requirement.status],
        requirement.status === "CONFIRMED" && requirement.sourceQuote
          ? "cursor-pointer hover:border-[#c4bfe0] hover:shadow-md"
          : "",
        isHighlighted
          ? "ring-2 ring-amber-400 bg-amber-50/20"
          : "bg-white"
      )}
    >
      <CardContent className="p-5 space-y-3">
        {/* Top row: status, category, actions */}
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <RequirementStatusBadge status={requirement.status} />
            <Badge variant="outline">{requirement.category}</Badge>
            {requirement.verification.downgraded && (
              <Badge
                variant="missing"
                className="text-[11px]"
                title={requirement.verification.reason}
              >
                <ShieldAlert className="h-3 w-3" />
                Downgraded (Unverified Quote)
              </Badge>
            )}
            {requirement.manuallyAdded && (
              <Badge variant="secondary" className="text-[11px]">
                Manual
              </Badge>
            )}
          </div>

          <div
            className="flex items-center gap-1"
            onClick={(e) => e.stopPropagation()}
          >
            {canHighlight && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2 text-xs text-[#4f46e5] hover:bg-[#ede9fe]"
                onClick={() => onHighlightQuote(requirement)}
                title="Highlight exact quote in client message"
              >
                <Highlighter className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Locate Quote</span>
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#64748b] hover:text-[#0f172a]"
              onClick={() => onEdit(requirement)}
              aria-label={`Edit ${requirement.title}`}
            >
              <Pencil className="h-3.5 w-3.5" />
            </Button>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="h-8 w-8 text-[#64748b] hover:text-rose-700 hover:bg-rose-50"
              onClick={() => onDelete(requirement)}
              aria-label={`Delete ${requirement.title}`}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        {/* Title & Description */}
        <div>
          <h4 className="text-base font-bold text-[#0f172a]">
            {requirement.title}
          </h4>
          <p className="mt-1 text-sm leading-relaxed text-[#475569]">
            {requirement.description}
          </p>
        </div>

        {/* Source Quote Box */}
        {requirement.sourceQuote ? (
          <div
            className={cn(
              "rounded-xl border px-3.5 py-2.5 text-xs",
              requirement.status === "CONFIRMED" &&
                requirement.verification.passed
                ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
                : requirement.verification.downgraded
                ? "border-rose-200 bg-rose-50/70 text-rose-950"
                : "border-[#e4e2f0] bg-[#f8f7fc] text-[#334155]"
            )}
          >
            <div className="flex items-center justify-between gap-2 font-semibold mb-1">
              <span className="inline-flex items-center gap-1">
                {requirement.verification.passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-700" />
                ) : (
                  <AlertTriangle className="h-3.5 w-3.5 text-rose-700" />
                )}
                {requirement.verification.passed
                  ? "Verified source quotation"
                  : "Unverified quote attempt"}
              </span>
              <span className="text-[11px] font-medium opacity-75">
                {requirement.sourceMessageId === "original"
                  ? "Original message"
                  : "Client reply"}
              </span>
            </div>
            <blockquote className="italic leading-relaxed">
              “{requirement.sourceQuote}”
            </blockquote>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-[#d9d6ea] bg-[#faf9fd] px-3 py-2 text-xs text-[#64748b]">
            No supporting client quotation attached.
          </div>
        )}

        {/* Conflicting second quote if present */}
        {requirement.conflictingQuote && (
          <div className="rounded-xl border border-violet-200 bg-violet-50 px-3.5 py-2.5 text-xs text-violet-950">
            <div className="font-semibold mb-1 flex items-center gap-1">
              <AlertTriangle className="h-3.5 w-3.5 text-violet-700" />
              Conflicting statement
            </div>
            <blockquote className="italic leading-relaxed">
              “{requirement.conflictingQuote}”
            </blockquote>
          </div>
        )}

        {/* Explanation */}
        <p className="text-xs leading-relaxed text-[#52607a]">
          <span className="font-semibold text-[#334155]">Why:</span>{" "}
          {requirement.explanation}
        </p>
      </CardContent>
    </Card>
  );
}
