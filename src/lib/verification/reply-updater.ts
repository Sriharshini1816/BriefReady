import type {
  BriefProject,
  ChangeDiffItem,
  ClientMessage,
  ClientQuestion,
  ContradictionItem,
  ReplyChangeSummary,
  RequirementItem,
  VagueStatement,
} from "@/types/brief";
import type {
  RawAiReplyUpdate,
  UpdateBriefRequestInput,
} from "@/lib/validation/schemas";
import { createId, sortQuestionsByPriority } from "@/lib/utils";
import {
  buildFullChecklist,
  computeReadiness,
  computeVerificationSummary,
} from "@/lib/verification/readiness";
import {
  cleanCandidateQuote,
  findExactQuoteInText,
  findQuoteInMessages,
  mergeRuleBasedVagueStatements,
  verifyRequirementStatus,
} from "@/lib/verification/quote-verifier";

/**
 * Reconciles an AI-generated reply update against an existing BriefProject.
 *
 * CRITICAL GUARANTEES:
 * 1. Original client message is ALWAYS preserved verbatim.
 * 2. Previous requirements are NEVER silently dropped.
 * 3. Newly confirmed requirements (changeType="newly_confirmed" or status upgrading
 *    to CONFIRMED) are verified ONLY against the NEW client reply—never against
 *    the original message alone.
 * 4. Every change is logged into a transparent ReplyChangeSummary + ChangeLogEntry.
 */
export function applyVerifiedReplyUpdate(params: {
  request: UpdateBriefRequestInput;
  rawUpdate: RawAiReplyUpdate;
  modelUsed: string;
  now?: string;
}): {
  updatedProject: BriefProject;
  changeSummary: ReplyChangeSummary;
  warnings: string[];
} {
  const {
    request,
    rawUpdate,
    modelUsed,
    now = new Date().toISOString(),
  } = params;

  const warnings: string[] = [];
  const existingReplyCount = request.messages.filter(
    (m) => m.role === "client_reply"
  ).length;
  const newReplyMessage: ClientMessage = {
    id: `reply-${existingReplyCount + 1}-${createId("m").slice(2)}`,
    role: "client_reply",
    label: `Client reply #${existingReplyCount + 1}`,
    content: request.clientReply,
    timestamp: now,
  };

  const allMessages: ClientMessage[] = [...request.messages, newReplyMessage];
  const reqMap = new Map<string, RequirementItem>(
    request.existingRequirements.map((r) => [r.id, { ...r }])
  );
  const touchedIds = new Set<string>();

  const newlyConfirmed: ChangeDiffItem[] = [];
  const newlyAdded: ChangeDiffItem[] = [];
  const newlyMissing: ChangeDiffItem[] = [];
  const newlyConflicting: ChangeDiffItem[] = [];
  const assumptionsUpdated: ChangeDiffItem[] = [];
  let downgradedFromAiCount = 0;

  for (const upd of rawUpdate.requirementUpdates) {
    const existing = upd.existingId ? reqMap.get(upd.existingId) : undefined;
    const cleanedQuote = cleanCandidateQuote(upd.sourceQuote || "");

    // Determine whether this transition attempts to confirm something new
    const isTransitionToConfirmed =
      upd.proposedStatus === "CONFIRMED" &&
      (!existing || existing.status !== "CONFIRMED");

    // STRICT RULE: A statement in the original message can NEVER confirm an existing
    // assumption/missing item or newly added confirmed requirement—only the new reply can!
    const allowedMessagesForVerification = isTransitionToConfirmed
      ? [newReplyMessage]
      : upd.changeType === "newly_confirmed"
      ? [newReplyMessage]
      : allMessages;

    const preferredMessageId =
      upd.quoteSource === "reply" ? newReplyMessage.id : "original";

    const verification = verifyRequirementStatus({
      proposedStatus: upd.proposedStatus,
      sourceQuote: cleanedQuote,
      allowedMessages: allowedMessagesForVerification,
      preferredMessageId,
      verifiedAt: now,
    });

    if (verification.downgraded) {
      downgradedFromAiCount++;
      warnings.push(
        isTransitionToConfirmed
          ? `Requirement "${upd.title}" could not be newly confirmed because the supporting quote was not found verbatim in the client's new reply. It remains Assumed.`
          : `Requirement "${upd.title}" was downgraded to Assumed because its quote failed verbatim verification.`
      );
    }

    const storedQuote =
      verification.passed && verification.matchedText
        ? verification.matchedText
        : cleanedQuote;

    if (existing) {
      touchedIds.add(existing.id);

      // Guardrail: never silently demote an already-verified CONFIRMED requirement to ASSUMED
      // purely because an AI update labeled it "unchanged" without re-quoting it properly.
      if (
        upd.changeType === "unchanged" &&
        existing.status === "CONFIRMED" &&
        existing.verification.passed
      ) {
        continue;
      }

      const prevStatus = existing.status;
      const finalStatus = verification.finalStatus;
      let finalExplanation = upd.explanation;
      if (verification.downgraded) {
        finalExplanation = `${upd.explanation} [Verification: Downgraded to Assumed — the quote must appear verbatim in the NEW client reply to confirm this item.]`;
      }

      // If downgrade happened on an existing MISSING requirement, keep it MISSING rather than disguising it as ASSUMED
      const safeStatus =
        verification.downgraded && prevStatus === "MISSING"
          ? "MISSING"
          : finalStatus;
      const safeVerification =
        safeStatus !== verification.finalStatus
          ? { ...verification, finalStatus: safeStatus }
          : verification;

      const nextItem: RequirementItem = {
        ...existing,
        title: upd.title,
        description: upd.description,
        category: upd.category,
        status: safeStatus,
        sourceQuote:
          safeStatus === "CONFIRMED"
            ? storedQuote
            : storedQuote || existing.sourceQuote,
        sourceMessageId:
          safeVerification.matchedMessageId ??
          (storedQuote ? newReplyMessage.id : existing.sourceMessageId),
        conflictingQuote: upd.conflictingQuote
          ? cleanCandidateQuote(upd.conflictingQuote)
          : existing.conflictingQuote,
        conflictingMessageId: upd.conflictingQuote
          ? newReplyMessage.id
          : existing.conflictingMessageId,
        explanation: finalExplanation,
        verification: safeVerification,
        updatedAt: now,
      };
      reqMap.set(existing.id, nextItem);

      if (prevStatus !== "CONFIRMED" && safeStatus === "CONFIRMED") {
        newlyConfirmed.push({
          requirementId: nextItem.id,
          title: nextItem.title,
          detail: "Confirmed by verbatim quote in the latest client reply.",
          previousStatus: prevStatus,
          newStatus: safeStatus,
          sourceQuote: nextItem.sourceQuote,
        });
      } else if (prevStatus !== "CONFLICTING" && safeStatus === "CONFLICTING") {
        newlyConflicting.push({
          requirementId: nextItem.id,
          title: nextItem.title,
          detail: nextItem.explanation,
          previousStatus: prevStatus,
          newStatus: safeStatus,
          sourceQuote: nextItem.sourceQuote,
        });
      } else if (prevStatus !== "MISSING" && safeStatus === "MISSING") {
        newlyMissing.push({
          requirementId: nextItem.id,
          title: nextItem.title,
          detail: nextItem.explanation,
          previousStatus: prevStatus,
          newStatus: safeStatus,
        });
      } else if (
        upd.changeType === "assumption_updated" ||
        verification.downgraded ||
        prevStatus !== safeStatus
      ) {
        assumptionsUpdated.push({
          requirementId: nextItem.id,
          title: nextItem.title,
          detail: nextItem.explanation,
          previousStatus: prevStatus,
          newStatus: safeStatus,
          sourceQuote: nextItem.sourceQuote || undefined,
        });
      }
    } else {
      // Newly added requirement
      const newId = createId("req");
      let finalExplanation = upd.explanation;
      if (verification.downgraded) {
        finalExplanation = `${upd.explanation} [Verification: Downgraded to Assumed — the quote was not found verbatim in the new client reply.]`;
      }
      const nextItem: RequirementItem = {
        id: newId,
        title: upd.title,
        description: upd.description,
        category: upd.category,
        sourceQuote: storedQuote,
        sourceMessageId: verification.matchedMessageId ?? newReplyMessage.id,
        conflictingQuote: upd.conflictingQuote
          ? cleanCandidateQuote(upd.conflictingQuote)
          : undefined,
        conflictingMessageId: upd.conflictingQuote
          ? newReplyMessage.id
          : undefined,
        status: verification.finalStatus,
        explanation: finalExplanation,
        verification,
        updatedAt: now,
      };
      reqMap.set(newId, nextItem);
      touchedIds.add(newId);

      if (nextItem.status === "CONFIRMED") {
        newlyConfirmed.push({
          requirementId: newId,
          title: nextItem.title,
          detail: "New requirement confirmed from latest client reply.",
          newStatus: nextItem.status,
          sourceQuote: nextItem.sourceQuote,
        });
        newlyAdded.push({
          requirementId: newId,
          title: nextItem.title,
          detail: nextItem.description,
          newStatus: nextItem.status,
          sourceQuote: nextItem.sourceQuote,
        });
      } else if (nextItem.status === "CONFLICTING") {
        newlyConflicting.push({
          requirementId: newId,
          title: nextItem.title,
          detail: nextItem.explanation,
          newStatus: nextItem.status,
          sourceQuote: nextItem.sourceQuote,
        });
      } else if (nextItem.status === "MISSING") {
        newlyMissing.push({
          requirementId: newId,
          title: nextItem.title,
          detail: nextItem.explanation,
          newStatus: nextItem.status,
        });
      } else {
        newlyAdded.push({
          requirementId: newId,
          title: nextItem.title,
          detail: nextItem.description,
          newStatus: nextItem.status,
          sourceQuote: nextItem.sourceQuote || undefined,
        });
      }
    }
  }

  const unchangedCount = request.existingRequirements.filter(
    (r) => !touchedIds.has(r.id)
  ).length;
  const updatedRequirements = Array.from(reqMap.values());

  // Checklist: preserve manually edited entries unless explicitly updated by user
  const existingChecklistMap = new Map(
    request.existingChecklist.map((c) => [c.key, c])
  );
  const mergedChecklistInput = buildFullChecklist().map((tpl) => {
    const incoming = rawUpdate.missingChecklist.find((c) => c.key === tpl.key);
    const existing = existingChecklistMap.get(tpl.key);
    if (incoming) {
      return {
        key: tpl.key,
        status: incoming.status,
        notes: incoming.notes,
        manuallyEdited: false,
      };
    }
    return {
      key: tpl.key,
      status: existing?.status ?? "not_specified",
      notes: existing?.notes ?? "",
      manuallyEdited: existing?.manuallyEdited ?? false,
    };
  });
  const missingChecklist = buildFullChecklist(mergedChecklistInput);

  // Vague statements: preserve existing + verify any new vague statements in new reply
  const newVague: VagueStatement[] = rawUpdate.newVagueStatements.map((v) => {
    const candidate = cleanCandidateQuote(v.quote || v.term);
    const match = findExactQuoteInText(newReplyMessage.content, candidate);
    const fallback = !match.found
      ? findExactQuoteInText(newReplyMessage.content, v.term)
      : match;
    const eff = match.found ? match : fallback;
    return {
      id: createId("vague"),
      term: v.term,
      quote: eff.found ? eff.matchedText : candidate,
      sourceMessageId: newReplyMessage.id,
      reason: v.reason,
      suggestedClarification: v.suggestedClarification,
      verified: eff.found,
      matchedStart: eff.found ? eff.matchedStart : -1,
      matchedEnd: eff.found ? eff.matchedEnd : -1,
      detectedBy: "ai",
    };
  });
  const vagueStatements = mergeRuleBasedVagueStatements(newReplyMessage, [
    ...request.existingVagueStatements,
    ...newVague,
  ]);

  // Contradictions: preserve existing + append verified new contradictions
  const newContradictions: ContradictionItem[] = rawUpdate.newContradictions.map(
    (c) => {
      const matchA = findQuoteInMessages(
        allMessages,
        c.statementA,
        c.statementASource === "reply" ? newReplyMessage.id : "original"
      );
      const matchB = findQuoteInMessages(
        allMessages,
        c.statementB,
        c.statementBSource === "reply" ? newReplyMessage.id : "original"
      );
      return {
        id: createId("contra"),
        title: c.title,
        description: c.description,
        statementA: matchA.found
          ? matchA.matchedText
          : cleanCandidateQuote(c.statementA),
        sourceMessageIdA: matchA.messageId ?? "original",
        verifiedA: matchA.found,
        statementB: matchB.found
          ? matchB.matchedText
          : cleanCandidateQuote(c.statementB),
        sourceMessageIdB: matchB.messageId ?? newReplyMessage.id,
        verifiedB: matchB.found,
        resolutionStatus: "open",
        relatedRequirementIds: c.relatedRequirementIds.filter((id) =>
          updatedRequirements.some((r) => r.id === id)
        ),
      };
    }
  );
  const contradictions = [...request.existingContradictions, ...newContradictions];

  // Questions: mark resolved IDs answered, deduplicate & append new questions
  const resolvedSet = new Set(rawUpdate.resolvedQuestionIds);
  const existingQuestions = request.existingQuestions.map((q) =>
    resolvedSet.has(q.id) ? { ...q, answered: true } : q
  );
  const existingQuestionTexts = new Set(
    existingQuestions.map((q) => q.question.trim().toLowerCase())
  );
  const reqByTitle = new Map(
    updatedRequirements.map((r) => [r.title.trim().toLowerCase(), r])
  );
  const addedQuestions: ClientQuestion[] = [];
  for (const q of rawUpdate.updatedQuestions) {
    const key = q.question.trim().toLowerCase();
    if (existingQuestionTexts.has(key)) continue;
    const rel = q.relatedRequirementTitle
      ? reqByTitle.get(q.relatedRequirementTitle.trim().toLowerCase())
      : undefined;
    addedQuestions.push({
      id: createId("q"),
      question: q.question,
      priority: q.priority,
      reason: q.reason,
      relatedRequirementId: rel?.id ?? null,
      relatedRequirementTitle: rel?.title ?? (q.relatedRequirementTitle || null),
      answered: false,
      createdAt: now,
    });
    existingQuestionTexts.add(key);
  }
  const questions = sortQuestionsByPriority([
    ...existingQuestions,
    ...addedQuestions,
  ]);

  const readiness = computeReadiness({
    requirements: updatedRequirements,
    missingChecklist,
    contradictions,
    questions,
    vagueStatements,
  });
  const verificationSummary = computeVerificationSummary(
    updatedRequirements,
    now
  );

  const changeSummary: ReplyChangeSummary = {
    newlyConfirmed,
    newlyAdded,
    newlyMissing,
    newlyConflicting,
    assumptionsUpdated,
    unchangedCount,
    downgradedFromAiCount,
  };

  const updatedProject: BriefProject = {
    id: createId("brief"), // Client keeps its own existing ID when merging
    name: request.projectName,
    clientName: request.clientName,
    category: request.category,
    createdAt: request.messages[0]?.timestamp ?? now,
    updatedAt: now,
    dataSource: "ai",
    modelUsed,
    originalMessage: request.originalMessage,
    messages: allMessages,
    summary: rawUpdate.updatedSummary,
    requirements: updatedRequirements,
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
        type: "client_reply_update",
        dataSource: "ai",
        sourceMessageId: newReplyMessage.id,
        summary: rawUpdate.changeOverview,
        diff: changeSummary,
      },
    ],
  };

  return { updatedProject, changeSummary, warnings };
}
