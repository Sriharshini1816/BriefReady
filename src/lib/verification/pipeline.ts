import type {
  BriefProject,
  ClientMessage,
  ContradictionItem,
  RequirementItem,
  VagueStatement,
} from "@/types/brief";
import type { RawAiAnalysis } from "@/lib/validation/schemas";
import { createId, sortQuestionsByPriority } from "@/lib/utils";
import {
  buildFullChecklist,
  computeReadiness,
  computeVerificationSummary,
} from "@/lib/verification/readiness";
import {
  cleanCandidateQuote,
  findExactQuoteInText,
  mergeRuleBasedVagueStatements,
  verifyRequirementStatus,
} from "@/lib/verification/quote-verifier";

/**
 * Transforms a validated raw AI analysis payload into a strictly verified
 * BriefProject. Every single candidate CONFIRMED requirement passes through
 * deterministic substring verification against the exact original message.
 */
export function buildVerifiedProjectFromAnalysis(params: {
  projectName: string;
  clientName: string;
  category: BriefProject["category"];
  originalMessage: string;
  raw: RawAiAnalysis;
  dataSource: "ai" | "demo";
  modelUsed?: string;
  now?: string;
}): { project: BriefProject; warnings: string[] } {
  const {
    projectName,
    clientName,
    category,
    originalMessage,
    raw,
    dataSource,
    modelUsed,
    now = new Date().toISOString(),
  } = params;

  const warnings: string[] = [];
  const originalMsgObj: ClientMessage = {
    id: "original",
    role: "client_original",
    label: "Original client message",
    content: originalMessage,
    timestamp: now,
  };
  const allowedMessages = [originalMsgObj];

  const requirements: RequirementItem[] = raw.requirements.map((item, idx) => {
    const cleanedQuote = cleanCandidateQuote(item.sourceQuote || "");
    const verification = verifyRequirementStatus({
      proposedStatus: item.proposedStatus,
      sourceQuote: cleanedQuote,
      allowedMessages,
      preferredMessageId: "original",
      verifiedAt: now,
    });

    if (verification.downgraded) {
      warnings.push(
        `Requirement "${item.title}" was downgraded from Confirmed to Assumed because its quote did not match verbatim in the original message.`
      );
    }

    let finalExplanation = item.explanation;
    if (verification.downgraded) {
      finalExplanation = `${item.explanation} [Verification: Downgraded to Assumed — the cited quote was not found verbatim in the client's original message.]`;
    }

    // Preserve matched exact slice when verified, otherwise retain cleaned quote for audit visibility
    const storedQuote =
      verification.passed && verification.matchedText
        ? verification.matchedText
        : cleanedQuote;

    return {
      id: item.id && /^[\w-]+$/.test(item.id) ? item.id : `req-${idx + 1}`,
      title: item.title,
      description: item.description,
      category: item.category,
      sourceQuote: storedQuote,
      sourceMessageId: verification.matchedMessageId ?? "original",
      conflictingQuote: item.conflictingQuote
        ? cleanCandidateQuote(item.conflictingQuote)
        : undefined,
      conflictingMessageId: item.conflictingQuote ? "original" : undefined,
      status: verification.finalStatus,
      explanation: finalExplanation,
      verification,
      updatedAt: now,
    };
  });

  // Deduplicate requirement IDs just in case AI emitted repeats
  const seenIds = new Set<string>();
  for (const req of requirements) {
    if (seenIds.has(req.id)) {
      req.id = createId("req");
    }
    seenIds.add(req.id);
  }

  // Verify vague statements against the original message and merge deterministic lexicon rules
  const aiVague: VagueStatement[] = raw.vagueStatements.map((v) => {
    const candidateQuote = cleanCandidateQuote(v.quote || v.term);
    const match = findExactQuoteInText(originalMessage, candidateQuote);
    const fallbackMatch = !match.found
      ? findExactQuoteInText(originalMessage, v.term)
      : match;
    const effective = match.found ? match : fallbackMatch;
    return {
      id: createId("vague"),
      term: v.term,
      quote: effective.found ? effective.matchedText : candidateQuote,
      sourceMessageId: "original",
      reason: v.reason,
      suggestedClarification: v.suggestedClarification,
      verified: effective.found,
      matchedStart: effective.found ? effective.matchedStart : -1,
      matchedEnd: effective.found ? effective.matchedEnd : -1,
      detectedBy: dataSource === "demo" ? "demo" : "ai",
    };
  });
  const vagueStatements = mergeRuleBasedVagueStatements(originalMsgObj, aiVague);

  // Verify contradictions
  const contradictions: ContradictionItem[] = raw.contradictions.map((c) => {
    const matchA = findExactQuoteInText(originalMessage, c.statementA);
    const matchB = findExactQuoteInText(originalMessage, c.statementB);
    return {
      id: createId("contra"),
      title: c.title,
      description: c.description,
      statementA: matchA.found ? matchA.matchedText : cleanCandidateQuote(c.statementA),
      sourceMessageIdA: "original",
      verifiedA: matchA.found,
      statementB: matchB.found ? matchB.matchedText : cleanCandidateQuote(c.statementB),
      sourceMessageIdB: "original",
      verifiedB: matchB.found,
      resolutionStatus: "open",
      relatedRequirementIds: c.relatedRequirementIds.filter((id) =>
        requirements.some((r) => r.id === id)
      ),
    };
  });

  // Match questions to related requirement IDs by title
  const reqByTitle = new Map(
    requirements.map((r) => [r.title.trim().toLowerCase(), r])
  );
  const questions = sortQuestionsByPriority(
    raw.questions.map((q) => {
      const normalizedTitle = (q.relatedRequirementTitle || "").trim().toLowerCase();
      const matchedReq = normalizedTitle ? reqByTitle.get(normalizedTitle) : undefined;
      return {
        id: createId("q"),
        question: q.question,
        priority: q.priority,
        reason: q.reason,
        relatedRequirementId: matchedReq?.id ?? null,
        relatedRequirementTitle: matchedReq?.title ?? (q.relatedRequirementTitle || null),
        answered: false,
        createdAt: now,
      };
    })
  );

  const missingChecklist = buildFullChecklist(raw.missingChecklist);
  const readiness = computeReadiness({
    requirements,
    missingChecklist,
    contradictions,
    questions,
    vagueStatements,
  });
  const verificationSummary = computeVerificationSummary(requirements, now);

  const project: BriefProject = {
    id: createId("brief"),
    name: projectName,
    clientName,
    category,
    createdAt: now,
    updatedAt: now,
    dataSource,
    modelUsed,
    originalMessage,
    messages: allowedMessages,
    summary: raw.summary,
    requirements,
    missingChecklist,
    vagueStatements,
    contradictions,
    questions,
    readiness,
    verificationSummary,
    changeHistory: [
      {
        id: createId("chg"),
        timestamp: now,
        type: dataSource === "demo" ? "demo_loaded" : "initial_analysis",
        dataSource,
        sourceMessageId: "original",
        summary:
          dataSource === "demo"
            ? `Loaded pre-prepared sample brief (${requirements.length} requirements checked through deterministic quote verifier).`
            : `Initial AI analysis completed (${verificationSummary.verifiedConfirmed} verified confirmed, ${verificationSummary.downgradedToAssumed} downgraded to assumed, ${readiness.counts.missing} missing, ${readiness.counts.conflicting} conflicting).`,
      },
    ],
  };

  return { project, warnings };
}
