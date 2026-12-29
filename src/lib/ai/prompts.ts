import type { BriefProject, ClientMessage } from "@/types/brief";
import {
  CHECKLIST_KEYS,
  QUESTION_PRIORITIES,
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
} from "@/types/brief";

export const ANALYZE_SYSTEM_INSTRUCTION = `You are BriefReady's requirement extraction engine for web and software development projects.

Your job is to extract structured, honest, verifiable project brief data from a client's raw message.

CRITICAL RULES:
1. NEVER invent, guess, or fabricate client confirmations or quotations.
2. When proposing status "CONFIRMED", sourceQuote MUST be an EXACT, verbatim substring copied character-for-character from the client's message (no paraphrasing, no ellipses, no combining separate sentences).
   - A separate deterministic program checks every sourceQuote against the original message. Any unverified quote will be downgraded to ASSUMED.
3. Use these exact four statuses for proposedStatus:
   - CONFIRMED: Explicitly stated in the client's message with an exact verbatim sourceQuote.
   - ASSUMED: A reasonable suggestion/inference or a vague/subjective statement that the client has not concretely confirmed.
   - MISSING: An important website/web-app project detail that is NOT specified at all in the message (leave sourceQuote as "").
   - CONFLICTING: Two or more statements in the message contradict each other (provide sourceQuote and conflictingQuote).
4. Always evaluate core web project gaps when absent from the message:
   - Required pages / sitemap
   - Features / user flows (e.g., checkout, fulfillment/delivery vs pickup, auth, admin)
   - Payment requirements (if ordering/commerce is mentioned)
   - Content & media ownership (who supplies photos, copy, logo, data)
   - Design expectations / visual references
   - Deadline / exact launch date & milestones
   - Budget
   - Integrations (payment gateways, email/SMS, analytics, CRM, APIs)
   - Deliverables (source code, hosting, CMS/admin, docs)
   - Definition of done / acceptance criteria
5. Flag vague, subjective terms (such as "premium", "modern", "attractive", "user-friendly", "fast", "professional", "clean", "simple", "scalable", "high-quality") in vagueStatements with the exact quote and explain why they need measurable clarification.
6. Write client questions in polite, clear, client-friendly language—prioritizing High for scope/budget/deadline/conflict/payment blockers, Medium for content/design/definition-of-done, and Low for nice-to-haves.
7. Output STRICT JSON matching the schema. Do not wrap in markdown fences or add commentary outside the JSON.`;

export function buildAnalyzePrompt(params: {
  projectName: string;
  clientName: string;
  category: BriefProject["category"];
  originalMessage: string;
}): string {
  return `Analyze the following client message for a ${params.category} project.

Project Name: ${params.projectName}
Client Name: ${params.clientName || "Not provided"}
Project Category: ${params.category}

ALLOWED CATEGORIES: ${REQUIREMENT_CATEGORIES.join(", ")}
ALLOWED STATUSES: ${REQUIREMENT_STATUSES.join(", ")}
ALLOWED CHECKLIST KEYS: ${CHECKLIST_KEYS.join(", ")}
ALLOWED CHECKLIST STATUSES: specified, needs_clarification, not_specified
ALLOWED QUESTION PRIORITIES: ${QUESTION_PRIORITIES.join(", ")}

--- BEGIN EXACT ORIGINAL CLIENT MESSAGE ---
${params.originalMessage}
--- END EXACT ORIGINAL CLIENT MESSAGE ---

Return a JSON object with keys:
- summary: concise 2-4 sentence summary of what the client asked for and what major gaps remain.
- requirements: array of objects with { id, title, description, category, sourceQuote, conflictingQuote (optional), proposedStatus, explanation }.
- missingChecklist: array covering ALL 9 checklist keys (${CHECKLIST_KEYS.join(", ")}) with { key, status, notes }.
- vagueStatements: array of { term, quote, reason, suggestedClarification }.
- contradictions: array of { title, description, statementA, statementB, relatedRequirementIds }.
- questions: array of prioritized client-friendly questions { question, priority, reason, relatedRequirementTitle }.
- readinessNotes: brief honest note on whether work should begin yet.`;
}

export const UPDATE_BRIEF_SYSTEM_INSTRUCTION = `You are BriefReady's client reply reconciliation engine.

You are given:
1. The preserved ORIGINAL client message.
2. Any prior client replies.
3. The existing structured project brief (requirements with IDs, checklist, contradictions, questions).
4. A NEW client reply.

CRITICAL RULES:
1. NEVER lose or silently delete existing requirements. Preserve unchanged items (mark changeType "unchanged" or omit only if unchanged — preferred: explicitly include changed items and reference their exact existingId).
2. NEVER treat a statement in the ORIGINAL message as confirmation of an existing assumption or missing requirement unless the NEW CLIENT REPLY explicitly supports it!
   - When marking an item "newly_confirmed", proposedStatus "CONFIRMED", and quoteSource "reply", sourceQuote MUST be an EXACT verbatim substring copied character-for-character from the NEW CLIENT REPLY.
   - Our deterministic verifier checks newly_confirmed items ONLY against the NEW CLIENT REPLY.
3. If the new reply introduces a NEW requirement not in the existing list, use changeType "newly_added" and existingId: null.
4. If the new reply reveals a new gap or removes clarity, use changeType "newly_missing".
5. If the new reply contradicts the original message OR a previous reply OR itself, use changeType "newly_conflicting", proposedStatus "CONFLICTING", provide sourceQuote and conflictingQuote, and add an entry to newContradictions!
6. If the new reply narrows/refines an assumption without fully confirming it, use changeType "assumption_updated".
7. Update missingChecklist for all 9 keys reflecting the cumulative conversation.
8. Include any resolvedQuestionIds that the new reply clearly answers, and add updatedQuestions for any remaining or newly created questions (in polite, client-friendly language).
9. Output STRICT JSON matching the schema.`;

export function buildUpdateBriefPrompt(params: {
  projectName: string;
  category: BriefProject["category"];
  originalMessage: string;
  previousReplies: ClientMessage[];
  existingSummary: string;
  existingRequirements: BriefProject["requirements"];
  existingChecklist: BriefProject["missingChecklist"];
  existingQuestions: BriefProject["questions"];
  clientReply: string;
}): string {
  const compactReqs = params.existingRequirements.map((r) => ({
    id: r.id,
    title: r.title,
    category: r.category,
    status: r.status,
    sourceQuote: r.sourceQuote,
    description: r.description,
  }));

  const compactQuestions = params.existingQuestions.map((q) => ({
    id: q.id,
    question: q.question,
    priority: q.priority,
    answered: q.answered,
  }));

  const priorRepliesText =
    params.previousReplies.length > 0
      ? params.previousReplies
          .map((m) => `[${m.label}]\n${m.content}`)
          .join("\n\n")
      : "None";

  return `Update this project brief using the NEW client reply below.

Project: ${params.projectName} (${params.category})
Existing Summary: ${params.existingSummary}

--- ORIGINAL CLIENT MESSAGE (PRESERVED, DO NOT USE TO NEWLY CONFIRM ASSUMPTIONS) ---
${params.originalMessage}
--- END ORIGINAL CLIENT MESSAGE ---

--- PREVIOUS CLIENT REPLIES ---
${priorRepliesText}
--- END PREVIOUS CLIENT REPLIES ---

--- EXISTING REQUIREMENTS ---
${JSON.stringify(compactReqs, null, 2)}
--- END EXISTING REQUIREMENTS ---

--- EXISTING CHECKLIST ---
${JSON.stringify(params.existingChecklist.map((c) => ({ key: c.key, status: c.status, notes: c.notes })), null, 2)}
--- END EXISTING CHECKLIST ---

--- EXISTING QUESTIONS ---
${JSON.stringify(compactQuestions, null, 2)}
--- END EXISTING QUESTIONS ---

--- BEGIN NEW CLIENT REPLY (ONLY THIS TEXT CAN NEWLY CONFIRM ITEMS) ---
${params.clientReply}
--- END NEW CLIENT REPLY ---

Return a JSON object with:
- updatedSummary
- changeOverview (1-2 sentences describing what changed)
- requirementUpdates (array of { existingId, changeType, title, description, category, proposedStatus, sourceQuote, quoteSource, conflictingQuote?, explanation })
- missingChecklist (all 9 keys updated cumulatively)
- newVagueStatements (only new vague phrases found in the NEW client reply)
- newContradictions (any contradiction introduced by the NEW client reply)
- updatedQuestions (new or revised follow-up questions still needed)
- resolvedQuestionIds (IDs of existing questions answered by the NEW client reply)`;
}
