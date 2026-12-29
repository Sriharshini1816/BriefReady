import {
  AlertTriangle,
  CheckCircle2,
  CircleDashed,
  HelpCircle,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  FlaskConical,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type {
  ChecklistStatus,
  QuestionPriority,
  ReadinessLevel,
  RequirementStatus,
} from "@/types/brief";

export function RequirementStatusBadge({ status }: { status: RequirementStatus }) {
  switch (status) {
    case "CONFIRMED":
      return (
        <Badge variant="confirmed">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Confirmed
        </Badge>
      );
    case "ASSUMED":
      return (
        <Badge variant="assumed">
          <HelpCircle className="h-3.5 w-3.5" />
          Assumed
        </Badge>
      );
    case "MISSING":
      return (
        <Badge variant="missing">
          <CircleDashed className="h-3.5 w-3.5" />
          Missing
        </Badge>
      );
    case "CONFLICTING":
      return (
        <Badge variant="conflicting">
          <AlertTriangle className="h-3.5 w-3.5" />
          Conflicting
        </Badge>
      );
  }
}

export function ReadinessBadge({
  level,
  label,
}: {
  level: ReadinessLevel;
  label?: string;
}) {
  if (level === "READY_TO_START") {
    return (
      <Badge variant="confirmed" className="px-3 py-1 text-xs">
        <ShieldCheck className="h-3.5 w-3.5" />
        {label ?? "Ready to Start"}
      </Badge>
    );
  }
  if (level === "NEEDS_CLARIFICATION") {
    return (
      <Badge variant="assumed" className="px-3 py-1 text-xs">
        <HelpCircle className="h-3.5 w-3.5" />
        {label ?? "Needs Clarification"}
      </Badge>
    );
  }
  return (
    <Badge variant="missing" className="px-3 py-1 text-xs">
      <ShieldAlert className="h-3.5 w-3.5" />
      {label ?? "Not Ready"}
    </Badge>
  );
}

export function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  const variant =
    priority === "High" ? "high" : priority === "Medium" ? "medium" : "low";
  return <Badge variant={variant}>{priority} priority</Badge>;
}

export function ChecklistStatusBadge({ status }: { status: ChecklistStatus }) {
  if (status === "specified") {
    return <Badge variant="confirmed">Specified</Badge>;
  }
  if (status === "needs_clarification") {
    return <Badge variant="assumed">Needs clarification</Badge>;
  }
  return <Badge variant="missing">Not specified</Badge>;
}

export function DataSourceBadge({ source }: { source: "ai" | "demo" }) {
  if (source === "demo") {
    return (
      <Badge variant="demo" title="Pre-prepared sample results (no AI call made)">
        <FlaskConical className="h-3 w-3" />
        Sample Demo Data
      </Badge>
    );
  }
  return (
    <Badge variant="secondary" title="Extracted via server-side Gemini API & verified">
      <Sparkles className="h-3 w-3 text-[#4f46e5]" />
      Gemini AI Verified
    </Badge>
  );
}
