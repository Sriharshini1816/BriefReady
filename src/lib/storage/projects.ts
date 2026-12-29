import { z } from "zod";
import type { BriefProject } from "@/types/brief";
import {
  CHECKLIST_KEYS,
  CHECKLIST_STATUSES,
  PROJECT_CATEGORIES,
  QUESTION_PRIORITIES,
  READINESS_LEVELS,
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
} from "@/types/brief";
import {
  computeReadiness,
  computeVerificationSummary,
} from "@/lib/verification/readiness";

export const STORAGE_KEY = "briefready.projects.v1";

const storedProjectSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  clientName: z.string().default(""),
  category: z.enum(PROJECT_CATEGORIES).catch("Website"),
  createdAt: z.string(),
  updatedAt: z.string(),
  dataSource: z.enum(["ai", "demo"]).catch("demo"),
  modelUsed: z.string().optional(),
  originalMessage: z.string(),
  messages: z.array(
    z.object({
      id: z.string(),
      role: z.enum(["client_original", "client_reply"]),
      label: z.string(),
      content: z.string(),
      timestamp: z.string(),
    })
  ),
  summary: z.string(),
  requirements: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      category: z.enum(REQUIREMENT_CATEGORIES).catch("Other"),
      sourceQuote: z.string(),
      sourceMessageId: z.string().default("original"),
      conflictingQuote: z.string().optional(),
      conflictingMessageId: z.string().optional(),
      status: z.enum(REQUIREMENT_STATUSES),
      explanation: z.string(),
      verification: z.object({
        passed: z.boolean(),
        matchType: z.enum(["exact", "normalized_exact", "none", "not_required"]),
        originalCandidateStatus: z.enum(REQUIREMENT_STATUSES),
        finalStatus: z.enum(REQUIREMENT_STATUSES),
        downgraded: z.boolean(),
        matchedMessageId: z.string().nullable(),
        matchedStart: z.number(),
        matchedEnd: z.number(),
        matchedText: z.string(),
        reason: z.string(),
        verifiedAt: z.string(),
        manuallyVerified: z.boolean().optional(),
      }),
      manuallyAdded: z.boolean().optional(),
      manuallyEdited: z.boolean().optional(),
      updatedAt: z.string(),
    })
  ),
  missingChecklist: z.array(
    z.object({
      key: z.enum(CHECKLIST_KEYS),
      label: z.string(),
      description: z.string(),
      status: z.enum(CHECKLIST_STATUSES),
      notes: z.string(),
      manuallyEdited: z.boolean().optional(),
    })
  ),
  vagueStatements: z.array(
    z.object({
      id: z.string(),
      term: z.string(),
      quote: z.string(),
      sourceMessageId: z.string(),
      reason: z.string(),
      suggestedClarification: z.string(),
      verified: z.boolean(),
      matchedStart: z.number(),
      matchedEnd: z.number(),
      detectedBy: z.enum(["ai", "rule", "demo"]),
    })
  ),
  contradictions: z.array(
    z.object({
      id: z.string(),
      title: z.string(),
      description: z.string(),
      statementA: z.string(),
      sourceMessageIdA: z.string(),
      verifiedA: z.boolean(),
      statementB: z.string(),
      sourceMessageIdB: z.string(),
      verifiedB: z.boolean(),
      resolutionStatus: z.enum(["open", "resolved"]),
      relatedRequirementIds: z.array(z.string()),
    })
  ),
  questions: z.array(
    z.object({
      id: z.string(),
      question: z.string(),
      priority: z.enum(QUESTION_PRIORITIES),
      reason: z.string(),
      relatedRequirementId: z.string().nullable(),
      relatedRequirementTitle: z.string().nullable(),
      answered: z.boolean(),
      manuallyEdited: z.boolean().optional(),
      createdAt: z.string(),
    })
  ),
  readiness: z.object({
    level: z.enum(READINESS_LEVELS),
    label: z.string(),
    score: z.number(),
    summary: z.string(),
    blockers: z.array(z.string()),
    warnings: z.array(z.string()),
    counts: z.object({
      total: z.number(),
      confirmed: z.number(),
      assumed: z.number(),
      missing: z.number(),
      conflicting: z.number(),
      downgraded: z.number(),
      openContradictions: z.number(),
      highPriorityQuestions: z.number(),
      unresolvedVague: z.number(),
      checklistSpecified: z.number(),
      checklistNeedsClarification: z.number(),
      checklistNotSpecified: z.number(),
    }),
  }),
  verificationSummary: z.object({
    totalAiConfirmedCandidates: z.number(),
    verifiedConfirmed: z.number(),
    downgradedToAssumed: z.number(),
    unverifiedQuoteItems: z.number(),
    lastVerifiedAt: z.string(),
  }),
  changeHistory: z.array(
    z.object({
      id: z.string(),
      timestamp: z.string(),
      type: z.enum([
        "initial_analysis",
        "client_reply_update",
        "manual_edit",
        "demo_loaded",
      ]),
      dataSource: z.enum(["ai", "demo", "manual"]),
      summary: z.string(),
      sourceMessageId: z.string().optional(),
      diff: z.any().optional(),
    })
  ),
});

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

export function loadProjects(storage?: StorageLike | null): BriefProject[] {
  const store = storage ?? getDefaultStorage();
  if (!store) return [];

  try {
    const raw = store.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    const valid: BriefProject[] = [];
    for (const item of parsed) {
      const res = storedProjectSchema.safeParse(item);
      if (res.success) {
        valid.push(res.data as BriefProject);
      }
    }
    return valid.sort(
      (a, b) =>
        new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
  } catch {
    return [];
  }
}

export function saveProjects(
  projects: BriefProject[],
  storage?: StorageLike | null
): boolean {
  const store = storage ?? getDefaultStorage();
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(projects));
    return true;
  } catch {
    return false;
  }
}

export function upsertProject(
  project: BriefProject,
  storage?: StorageLike | null
): BriefProject[] {
  const refreshed: BriefProject = {
    ...project,
    readiness: computeReadiness({
      requirements: project.requirements,
      missingChecklist: project.missingChecklist,
      contradictions: project.contradictions,
      questions: project.questions,
      vagueStatements: project.vagueStatements,
    }),
    verificationSummary: computeVerificationSummary(
      project.requirements,
      project.verificationSummary.lastVerifiedAt
    ),
  };

  const existing = loadProjects(storage);
  const idx = existing.findIndex((p) => p.id === refreshed.id);
  const next =
    idx >= 0
      ? existing.map((p, i) => (i === idx ? refreshed : p))
      : [refreshed, ...existing];
  saveProjects(next, storage);
  return next.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
  );
}

export function getProjectById(
  id: string,
  storage?: StorageLike | null
): BriefProject | null {
  return loadProjects(storage).find((p) => p.id === id) ?? null;
}

export function deleteProjectById(
  id: string,
  storage?: StorageLike | null
): BriefProject[] {
  const next = loadProjects(storage).filter((p) => p.id !== id);
  saveProjects(next, storage);
  return next;
}

export function recalculateProjectState(project: BriefProject): BriefProject {
  const now = new Date().toISOString();
  return {
    ...project,
    updatedAt: now,
    readiness: computeReadiness({
      requirements: project.requirements,
      missingChecklist: project.missingChecklist,
      contradictions: project.contradictions,
      questions: project.questions,
      vagueStatements: project.vagueStatements,
    }),
    verificationSummary: computeVerificationSummary(project.requirements, now),
  };
}
