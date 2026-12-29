export const REQUIREMENT_CATEGORIES = [
  "Pages",
  "Features",
  "Design",
  "Content",
  "Integrations",
  "Deadline",
  "Budget",
  "Deliverables",
  "Definition of done",
  "Other",
] as const;

export type RequirementCategory = (typeof REQUIREMENT_CATEGORIES)[number];

export const REQUIREMENT_STATUSES = [
  "CONFIRMED",
  "ASSUMED",
  "MISSING",
  "CONFLICTING",
] as const;

export type RequirementStatus = (typeof REQUIREMENT_STATUSES)[number];

export const PROJECT_CATEGORIES = [
  "Website",
  "Web Application",
  "E-Commerce Store",
  "Landing Page",
  "SaaS / Dashboard",
  "Booking / Ordering Site",
  "Other",
] as const;

export type ProjectCategory = (typeof PROJECT_CATEGORIES)[number];

export const CHECKLIST_KEYS = [
  "pages",
  "features",
  "content",
  "design",
  "deadline",
  "budget",
  "integrations",
  "deliverables",
  "definition_of_done",
] as const;

export type ChecklistKey = (typeof CHECKLIST_KEYS)[number];

export const CHECKLIST_STATUSES = [
  "specified",
  "needs_clarification",
  "not_specified",
] as const;

export type ChecklistStatus = (typeof CHECKLIST_STATUSES)[number];

export const QUESTION_PRIORITIES = ["High", "Medium", "Low"] as const;

export type QuestionPriority = (typeof QUESTION_PRIORITIES)[number];

export const READINESS_LEVELS = [
  "READY_TO_START",
  "NEEDS_CLARIFICATION",
  "NOT_READY",
] as const;

export type ReadinessLevel = (typeof READINESS_LEVELS)[number];

export interface ClientMessage {
  id: string;
  role: "client_original" | "client_reply";
  label: string;
  content: string;
  timestamp: string;
}

export interface QuoteVerification {
  passed: boolean;
  matchType: "exact" | "normalized_exact" | "none" | "not_required";
  originalCandidateStatus: RequirementStatus;
  finalStatus: RequirementStatus;
  downgraded: boolean;
  matchedMessageId: string | null;
  matchedStart: number;
  matchedEnd: number;
  matchedText: string;
  reason: string;
  verifiedAt: string;
  manuallyVerified?: boolean;
}

export interface RequirementItem {
  id: string;
  title: string;
  description: string;
  category: RequirementCategory;
  sourceQuote: string;
  sourceMessageId: string;
  conflictingQuote?: string;
  conflictingMessageId?: string;
  status: RequirementStatus;
  explanation: string;
  verification: QuoteVerification;
  manuallyAdded?: boolean;
  manuallyEdited?: boolean;
  updatedAt: string;
}

export interface ChecklistItem {
  key: ChecklistKey;
  label: string;
  description: string;
  status: ChecklistStatus;
  notes: string;
  manuallyEdited?: boolean;
}

export interface VagueStatement {
  id: string;
  term: string;
  quote: string;
  sourceMessageId: string;
  reason: string;
  suggestedClarification: string;
  verified: boolean;
  matchedStart: number;
  matchedEnd: number;
  detectedBy: "ai" | "rule" | "demo";
}

export interface ContradictionItem {
  id: string;
  title: string;
  description: string;
  statementA: string;
  sourceMessageIdA: string;
  verifiedA: boolean;
  statementB: string;
  sourceMessageIdB: string;
  verifiedB: boolean;
  resolutionStatus: "open" | "resolved";
  relatedRequirementIds: string[];
}

export interface ClientQuestion {
  id: string;
  question: string;
  priority: QuestionPriority;
  reason: string;
  relatedRequirementId: string | null;
  relatedRequirementTitle: string | null;
  answered: boolean;
  manuallyEdited?: boolean;
  createdAt: string;
}

export interface ReadinessAssessment {
  level: ReadinessLevel;
  label: string;
  score: number;
  summary: string;
  blockers: string[];
  warnings: string[];
  counts: {
    total: number;
    confirmed: number;
    assumed: number;
    missing: number;
    conflicting: number;
    downgraded: number;
    openContradictions: number;
    highPriorityQuestions: number;
    unresolvedVague: number;
    checklistSpecified: number;
    checklistNeedsClarification: number;
    checklistNotSpecified: number;
  };
}

export interface ChangeDiffItem {
  requirementId: string;
  title: string;
  detail: string;
  previousStatus?: RequirementStatus;
  newStatus?: RequirementStatus;
  sourceQuote?: string;
}

export interface ReplyChangeSummary {
  newlyConfirmed: ChangeDiffItem[];
  newlyAdded: ChangeDiffItem[];
  newlyMissing: ChangeDiffItem[];
  newlyConflicting: ChangeDiffItem[];
  assumptionsUpdated: ChangeDiffItem[];
  unchangedCount: number;
  downgradedFromAiCount: number;
}

export interface ChangeLogEntry {
  id: string;
  timestamp: string;
  type: "initial_analysis" | "client_reply_update" | "manual_edit" | "demo_loaded";
  dataSource: "ai" | "demo" | "manual";
  summary: string;
  sourceMessageId?: string;
  diff?: ReplyChangeSummary;
}

export interface VerificationSummary {
  totalAiConfirmedCandidates: number;
  verifiedConfirmed: number;
  downgradedToAssumed: number;
  unverifiedQuoteItems: number;
  lastVerifiedAt: string;
}

export interface BriefProject {
  id: string;
  name: string;
  clientName: string;
  category: ProjectCategory;
  createdAt: string;
  updatedAt: string;
  dataSource: "ai" | "demo";
  modelUsed?: string;
  originalMessage: string;
  messages: ClientMessage[];
  summary: string;
  requirements: RequirementItem[];
  missingChecklist: ChecklistItem[];
  vagueStatements: VagueStatement[];
  contradictions: ContradictionItem[];
  questions: ClientQuestion[];
  readiness: ReadinessAssessment;
  verificationSummary: VerificationSummary;
  changeHistory: ChangeLogEntry[];
}

export interface AnalyzeApiResponse {
  project: BriefProject;
  warnings: string[];
}

export interface UpdateBriefApiResponse {
  project: BriefProject;
  changeSummary: ReplyChangeSummary;
  warnings: string[];
}

export type ApiErrorCode =
  | "MISSING_API_KEY"
  | "INVALID_API_KEY"
  | "MODEL_NOT_FOUND"
  | "VALIDATION_ERROR"
  | "MALFORMED_AI_RESPONSE"
  | "RATE_LIMIT"
  | "TIMEOUT"
  | "SERVICE_UNAVAILABLE"
  | "AI_PROVIDER_ERROR"
  | "INTERNAL_ERROR";

export interface ApiErrorResponse {
  error: string;
  code: ApiErrorCode;
  details?: string;
  model?: string;
  canUseDemo?: boolean;
}
