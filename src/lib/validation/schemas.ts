import { z } from "zod";
import {
  CHECKLIST_KEYS,
  CHECKLIST_STATUSES,
  PROJECT_CATEGORIES,
  QUESTION_PRIORITIES,
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
} from "@/types/brief";

export const analyzeRequestSchema = z.object({
  projectName: z
    .string()
    .trim()
    .min(2, "Project name must be at least 2 characters.")
    .max(120, "Project name must be 120 characters or fewer."),
  clientName: z
    .string()
    .trim()
    .max(100, "Client name must be 100 characters or fewer.")
    .optional()
    .default(""),
  category: z.enum(PROJECT_CATEGORIES).default("Website"),
  originalMessage: z
    .string()
    .trim()
    .min(10, "Please paste a client message of at least 10 characters.")
    .max(25000, "Client message must be 25,000 characters or fewer."),
});

export type AnalyzeRequestInput = z.infer<typeof analyzeRequestSchema>;

// Strict schema for raw Gemini response validation on /api/analyze
export const aiRequirementSchema = z.object({
  id: z.string().min(1).max(60).nullish().transform((v) => v ?? undefined),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(1200),
  category: z.enum(REQUIREMENT_CATEGORIES).catch("Other"),
  sourceQuote: z.string().max(1500).nullish().transform((v) => v ?? ""),
  conflictingQuote: z.string().max(1500).nullish().transform((v) => v ?? undefined),
  proposedStatus: z.enum(REQUIREMENT_STATUSES),
  explanation: z.string().trim().min(2).max(1200),
});

export const aiChecklistItemSchema = z.object({
  key: z.enum(CHECKLIST_KEYS),
  status: z.enum(CHECKLIST_STATUSES),
  notes: z.string().max(500).default(""),
});

export const aiVagueStatementSchema = z.object({
  term: z.string().trim().min(1).max(80),
  quote: z.string().max(600).default(""),
  reason: z.string().trim().min(2).max(800),
  suggestedClarification: z.string().trim().min(2).max(600),
});

export const aiContradictionSchema = z.object({
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(1000),
  statementA: z.string().trim().min(1).max(800),
  statementB: z.string().trim().min(1).max(800),
  relatedRequirementIds: z.array(z.string()).default([]),
});

export const aiQuestionSchema = z.object({
  question: z.string().trim().min(5).max(600),
  priority: z.enum(QUESTION_PRIORITIES).catch("Medium"),
  reason: z.string().trim().min(2).max(600),
  relatedRequirementTitle: z.string().max(160).nullish().transform((v) => v ?? ""),
});

export const aiAnalysisResponseSchema = z.object({
  summary: z.string().trim().min(10).max(2000),
  requirements: z.array(aiRequirementSchema).min(1).max(60),
  missingChecklist: z.array(aiChecklistItemSchema).default([]),
  vagueStatements: z.array(aiVagueStatementSchema).default([]),
  contradictions: z.array(aiContradictionSchema).default([]),
  questions: z.array(aiQuestionSchema).default([]),
  readinessNotes: z.string().max(1000).nullish().transform((v) => v ?? ""),
});

export type RawAiAnalysis = z.infer<typeof aiAnalysisResponseSchema>;

// Client reply update request schema
const existingRequirementSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  description: z.string(),
  category: z.enum(REQUIREMENT_CATEGORIES),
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
});

const clientMessageSchema = z.object({
  id: z.string().min(1),
  role: z.enum(["client_original", "client_reply"]),
  label: z.string().min(1),
  content: z.string().min(1),
  timestamp: z.string(),
});

export const updateBriefRequestSchema = z.object({
  projectName: z.string().trim().min(1).max(120),
  clientName: z.string().max(100).optional().default(""),
  category: z.enum(PROJECT_CATEGORIES),
  originalMessage: z.string().trim().min(1).max(25000),
  messages: z.array(clientMessageSchema).min(1),
  existingSummary: z.string().default(""),
  existingRequirements: z.array(existingRequirementSchema),
  existingChecklist: z.array(
    z.object({
      key: z.enum(CHECKLIST_KEYS),
      label: z.string(),
      description: z.string(),
      status: z.enum(CHECKLIST_STATUSES),
      notes: z.string(),
      manuallyEdited: z.boolean().optional(),
    })
  ),
  existingVagueStatements: z
    .array(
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
    )
    .default([]),
  existingContradictions: z
    .array(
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
    )
    .default([]),
  existingQuestions: z
    .array(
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
    )
    .default([]),
  clientReply: z
    .string()
    .trim()
    .min(3, "Please paste the client's reply (at least 3 characters).")
    .max(25000, "Client reply must be 25,000 characters or fewer."),
});

export type UpdateBriefRequestInput = z.infer<typeof updateBriefRequestSchema>;

// Strict schema for raw Gemini response validation on /api/update-brief
export const aiReplyRequirementUpdateSchema = z.object({
  existingId: z.string().nullable().optional(),
  changeType: z.enum([
    "newly_confirmed",
    "newly_added",
    "newly_missing",
    "newly_conflicting",
    "assumption_updated",
    "unchanged",
  ]),
  title: z.string().trim().min(2).max(160),
  description: z.string().trim().min(2).max(1200),
  category: z.enum(REQUIREMENT_CATEGORIES).catch("Other"),
  proposedStatus: z.enum(REQUIREMENT_STATUSES),
  sourceQuote: z.string().max(1500).default(""),
  quoteSource: z.enum(["reply", "original", "none"]).default("none"),
  conflictingQuote: z.string().max(1500).optional(),
  explanation: z.string().trim().min(2).max(1200),
});

export const aiReplyUpdateResponseSchema = z.object({
  updatedSummary: z.string().trim().min(10).max(2000),
  changeOverview: z.string().trim().min(5).max(800),
  requirementUpdates: z.array(aiReplyRequirementUpdateSchema).default([]),
  missingChecklist: z.array(aiChecklistItemSchema).default([]),
  newVagueStatements: z.array(aiVagueStatementSchema).default([]),
  newContradictions: z
    .array(
      z.object({
        title: z.string().trim().min(2).max(160),
        description: z.string().trim().min(2).max(1000),
        statementA: z.string().trim().min(1).max(800),
        statementASource: z.enum(["original", "reply"]).default("original"),
        statementB: z.string().trim().min(1).max(800),
        statementBSource: z.enum(["original", "reply"]).default("reply"),
        relatedRequirementIds: z.array(z.string()).default([]),
      })
    )
    .default([]),
  updatedQuestions: z.array(aiQuestionSchema).default([]),
  resolvedQuestionIds: z.array(z.string()).default([]),
});

export type RawAiReplyUpdate = z.infer<typeof aiReplyUpdateResponseSchema>;
