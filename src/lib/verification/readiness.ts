import type {
  ChecklistItem,
  ChecklistKey,
  ClientQuestion,
  ContradictionItem,
  ReadinessAssessment,
  ReadinessLevel,
  RequirementItem,
  VagueStatement,
  VerificationSummary,
} from "@/types/brief";

export const DEFAULT_CHECKLIST_TEMPLATES: Array<{
  key: ChecklistKey;
  label: string;
  description: string;
}> = [
  {
    key: "pages",
    label: "Required pages",
    description: "Exact list of pages or screens needed (e.g., Home, Menu, About, Checkout).",
  },
  {
    key: "features",
    label: "Features & flows",
    description: "Core user actions, accounts, search, ordering, dashboards, or admin tools.",
  },
  {
    key: "content",
    label: "Content & assets",
    description: "Who supplies copywriting, photos, logos, product details, and brand assets.",
  },
  {
    key: "design",
    label: "Design expectations",
    description: "Visual direction, reference sites, brand guidelines, and responsive targets.",
  },
  {
    key: "deadline",
    label: "Deadline & milestones",
    description: "Exact launch date, review checkpoints, and dependencies.",
  },
  {
    key: "budget",
    label: "Budget",
    description: "Project budget range, currency, payment milestones, and hosting/tool costs.",
  },
  {
    key: "integrations",
    label: "Integrations",
    description: "Payment gateways, email/SMS, CRM, analytics, maps, or third-party APIs.",
  },
  {
    key: "deliverables",
    label: "Deliverables",
    description: "Source code, deployment, CMS access, documentation, training, or handover items.",
  },
  {
    key: "definition_of_done",
    label: "Definition of done",
    description: "Measurable acceptance criteria, testing sign-off, and post-launch support terms.",
  },
];

export function buildFullChecklist(
  incoming?: Array<{ key: ChecklistKey; status: ChecklistItem["status"]; notes: string; manuallyEdited?: boolean }>
): ChecklistItem[] {
  const byKey = new Map(incoming?.map((i) => [i.key, i]) ?? []);
  return DEFAULT_CHECKLIST_TEMPLATES.map((tpl) => {
    const found = byKey.get(tpl.key);
    return {
      key: tpl.key,
      label: tpl.label,
      description: tpl.description,
      status: found?.status ?? "not_specified",
      notes: found?.notes ?? "",
      manuallyEdited: found?.manuallyEdited ?? false,
    };
  });
}

export function computeReadiness(params: {
  requirements: RequirementItem[];
  missingChecklist: ChecklistItem[];
  contradictions: ContradictionItem[];
  questions: ClientQuestion[];
  vagueStatements: VagueStatement[];
}): ReadinessAssessment {
  const { requirements, missingChecklist, contradictions, questions, vagueStatements } = params;

  const confirmed = requirements.filter((r) => r.status === "CONFIRMED").length;
  const assumed = requirements.filter((r) => r.status === "ASSUMED").length;
  const missing = requirements.filter((r) => r.status === "MISSING").length;
  const conflicting = requirements.filter((r) => r.status === "CONFLICTING").length;
  const downgraded = requirements.filter((r) => r.verification.downgraded).length;
  const openContradictions = contradictions.filter(
    (c) => c.resolutionStatus === "open"
  ).length;
  const highPriorityQuestions = questions.filter(
    (q) => q.priority === "High" && !q.answered
  ).length;
  const unresolvedVague = vagueStatements.length;

  const checklistSpecified = missingChecklist.filter(
    (i) => i.status === "specified"
  ).length;
  const checklistNeedsClarification = missingChecklist.filter(
    (i) => i.status === "needs_clarification"
  ).length;
  const checklistNotSpecified = missingChecklist.filter(
    (i) => i.status === "not_specified"
  ).length;

  const blockers: string[] = [];
  const warnings: string[] = [];

  if (conflicting > 0) {
    blockers.push(
      `${conflicting} conflicting requirement${conflicting === 1 ? "" : "s"} must be resolved before work begins.`
    );
  }
  if (openContradictions > 0) {
    blockers.push(
      `${openContradictions} open contradiction${openContradictions === 1 ? "" : "s"} detected in client statements.`
    );
  }
  if (missing > 0) {
    blockers.push(
      `${missing} missing requirement${missing === 1 ? "" : "s"} lack client specification.`
    );
  }
  if (checklistNotSpecified > 0) {
    blockers.push(
      `${checklistNotSpecified} checklist area${checklistNotSpecified === 1 ? " is" : "s are"} still not specified.`
    );
  }
  if (confirmed === 0) {
    blockers.push("No requirements have verified supporting quotes from the client yet.");
  }

  if (assumed > 0) {
    warnings.push(
      `${assumed} requirement${assumed === 1 ? " is" : "s are"} assumed and awaiting explicit client confirmation.`
    );
  }
  if (downgraded > 0) {
    warnings.push(
      `${downgraded} AI confirmation candidate${downgraded === 1 ? " was" : "s were"} downgraded to Assumed because its quote failed verbatim verification.`
    );
  }
  if (unresolvedVague > 0) {
    warnings.push(
      `${unresolvedVague} vague phrase${unresolvedVague === 1 ? "" : "s"} need measurable criteria.`
    );
  }
  if (checklistNeedsClarification > 0) {
    warnings.push(
      `${checklistNeedsClarification} checklist area${checklistNeedsClarification === 1 ? "" : "s"} need clarification.`
    );
  }

  // Deterministic transparent score (0-100)
  const totalChecklist = Math.max(1, missingChecklist.length);
  const checklistScore =
    ((checklistSpecified * 1 + checklistNeedsClarification * 0.4) / totalChecklist) * 50;
  const totalReqs = Math.max(1, requirements.length);
  const reqScore = ((confirmed * 1 + assumed * 0.25) / totalReqs) * 50;
  const penalty =
    conflicting * 12 + openContradictions * 10 + Math.min(unresolvedVague, 4) * 3;
  const rawScore = Math.round(Math.max(0, Math.min(100, checklistScore + reqScore - penalty)));

  let level: ReadinessLevel;
  let label: string;
  let summary: string;

  const hasHardConflict = conflicting > 0 || openContradictions > 0;
  const hasBlockingMissing = missing > 0 || checklistNotSpecified > 0;

  if (
    confirmed > 0 &&
    !hasHardConflict &&
    !hasBlockingMissing &&
    checklistNeedsClarification === 0 &&
    assumed === 0
  ) {
    level = "READY_TO_START";
    label = "Ready to Start";
    summary =
      "All core checklist areas are specified, every requirement is quote-verified, and no conflicts or missing details remain.";
  } else if (
    hasHardConflict ||
    confirmed === 0 ||
    missing >= 2 ||
    checklistNotSpecified >= 3
  ) {
    level = "NOT_READY";
    label = "Not Ready — Blocking Gaps";
    summary = hasHardConflict
      ? "Do not start building yet. Conflicting statements and missing details create high risk of scope disputes and unpaid rework."
      : "Do not start building yet. Critical project details are still unspecified and need client confirmation before quoting or coding.";
  } else {
    level = "NEEDS_CLARIFICATION";
    label = "Needs Clarification";
    summary =
      "Core direction is captured, but unconfirmed assumptions, vague phrases, or remaining clarifications should be signed off with the client first.";
  }

  // Prevent misleading high scores when blockers remain
  const score =
    level === "NOT_READY"
      ? Math.min(rawScore, 59)
      : level === "NEEDS_CLARIFICATION"
      ? Math.min(rawScore, 84)
      : rawScore;

  return {
    level,
    label,
    score,
    summary,
    blockers,
    warnings,
    counts: {
      total: requirements.length,
      confirmed,
      assumed,
      missing,
      conflicting,
      downgraded,
      openContradictions,
      highPriorityQuestions,
      unresolvedVague,
      checklistSpecified,
      checklistNeedsClarification,
      checklistNotSpecified,
    },
  };
}

export function computeVerificationSummary(
  requirements: RequirementItem[],
  verifiedAt = new Date().toISOString()
): VerificationSummary {
  const totalAiConfirmedCandidates = requirements.filter(
    (r) => r.verification.originalCandidateStatus === "CONFIRMED"
  ).length;
  const verifiedConfirmed = requirements.filter(
    (r) => r.status === "CONFIRMED" && r.verification.passed
  ).length;
  const downgradedToAssumed = requirements.filter(
    (r) => r.verification.downgraded
  ).length;
  const unverifiedQuoteItems = requirements.filter(
    (r) => !r.verification.passed && r.verification.matchType === "none"
  ).length;

  return {
    totalAiConfirmedCandidates,
    verifiedConfirmed,
    downgradedToAssumed,
    unverifiedQuoteItems,
    lastVerifiedAt: verifiedAt,
  };
}
