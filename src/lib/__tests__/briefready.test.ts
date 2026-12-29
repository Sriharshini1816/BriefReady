import { describe, expect, it } from "vitest";
import {
  cleanCandidateQuote,
  findExactQuoteInText,
  mergeRuleBasedVagueStatements,
  verifyRequirementStatus,
} from "@/lib/verification/quote-verifier";
import { buildVerifiedProjectFromAnalysis } from "@/lib/verification/pipeline";
import { applyVerifiedReplyUpdate } from "@/lib/verification/reply-updater";
import {
  buildFullChecklist,
  computeReadiness,
} from "@/lib/verification/readiness";
import {
  aiAnalysisResponseSchema,
  aiReplyUpdateResponseSchema,
  type RawAiAnalysis,
  type RawAiReplyUpdate,
} from "@/lib/validation/schemas";
import {
  BriefReadyAiError,
  parseJsonFromAiText,
} from "@/lib/ai/gemini-client";
import {
  BAKERY_EXAMPLE_INPUT,
  createBakeryDemoProject,
} from "@/lib/ai/demo-data";
import {
  deleteProjectById,
  getProjectById,
  loadProjects,
  recalculateProjectState,
  STORAGE_KEY,
  upsertProject,
  type StorageLike,
} from "@/lib/storage/projects";
import {
  buildBriefPdfDocument,
  sanitizePdfText,
} from "@/lib/pdf/export-pdf";
import type { ClientMessage } from "@/types/brief";

function createMemoryStorage(): StorageLike {
  const store = new Map<string, string>();
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => {
      store.set(key, val);
    },
    removeItem: (key) => {
      store.delete(key);
    },
  };
}

const BAKERY_MSG: ClientMessage = {
  id: "original",
  role: "client_original",
  label: "Original client message",
  content: BAKERY_EXAMPLE_INPUT.originalMessage,
  timestamp: "2026-10-01T10:00:00.000Z",
};

describe("Quote verification (No Quote, No Confirmation)", () => {
  it("verifies exact verbatim substrings", () => {
    const res = findExactQuoteInText(
      BAKERY_MSG.content,
      "People should be able to order cakes."
    );
    expect(res.found).toBe(true);
    expect(res.matchType).toBe("exact");
    expect(res.matchedText).toBe("People should be able to order cakes.");
  });

  it("handles outer quotation marks and minor whitespace/case differences without altering matchedText", () => {
    expect(cleanCandidateQuote('"before Diwali"')).toBe("before Diwali");
    const res = findExactQuoteInText(
      "We need   online\ncheckout before\u2014Diwali",
      '"online checkout"'
    );
    expect(res.found).toBe(true);
    expect(res.matchType).toBe("normalized_exact");
    expect(res.matchedText).toBe("online\ncheckout");
  });

  it("rejects fabricated, paraphrased, or altered quotations", () => {
    expect(
      findExactQuoteInText(
        BAKERY_MSG.content,
        "Customers should pay online via Stripe"
      ).found
    ).toBe(false);

    // Paraphrased wording must fail
    expect(
      findExactQuoteInText(
        BAKERY_MSG.content,
        "Users can purchase cakes online"
      ).found
    ).toBe(false);

    // Subtle word swap must fail
    expect(
      findExactQuoteInText(
        BAKERY_MSG.content,
        "Need a website for my pastry shop before Diwali."
      ).found
    ).toBe(false);
  });

  it("rejects empty or too-short quotes and enforces word boundaries on short matches", () => {
    expect(findExactQuoteInText(BAKERY_MSG.content, "").found).toBe(false);
    expect(findExactQuoteInText(BAKERY_MSG.content, "  ").found).toBe(false);
    expect(findExactQuoteInText(BAKERY_MSG.content, "ab").found).toBe(false);
    // "ake" inside "bakery" / "cakes" must NOT match!
    expect(findExactQuoteInText(BAKERY_MSG.content, "ake").found).toBe(false);
  });

  it("downgrades an AI-proposed CONFIRMED item to ASSUMED when its quotation is unsupported", () => {
    const verification = verifyRequirementStatus({
      proposedStatus: "CONFIRMED",
      sourceQuote: "Include Razorpay payment gateway and delivery tracking",
      allowedMessages: [BAKERY_MSG],
    });
    expect(verification.passed).toBe(false);
    expect(verification.downgraded).toBe(true);
    expect(verification.originalCandidateStatus).toBe("CONFIRMED");
    expect(verification.finalStatus).toBe("ASSUMED");
  });

  it("allows CONFIRMED only when verified verbatim in an authorized message", () => {
    const verification = verifyRequirementStatus({
      proposedStatus: "CONFIRMED",
      sourceQuote: "before Diwali",
      allowedMessages: [BAKERY_MSG],
    });
    expect(verification.passed).toBe(true);
    expect(verification.downgraded).toBe(false);
    expect(verification.finalStatus).toBe("CONFIRMED");
  });

  it("ensures pipeline downgrades hallucinated AI confirmation items end-to-end", () => {
    const raw: RawAiAnalysis = {
      summary: "Client wants a bakery site before Diwali with cake ordering.",
      requirements: [
        {
          id: "r1",
          title: "Cake ordering",
          description: "Customers order cakes.",
          category: "Features",
          sourceQuote: "People should be able to order cakes.",
          proposedStatus: "CONFIRMED",
          explanation: "Explicitly stated.",
        },
        {
          id: "r2",
          title: "Online Stripe checkout",
          description: "AI hallucinated Stripe payments.",
          category: "Integrations",
          sourceQuote: "Support Stripe and Apple Pay checkout",
          proposedStatus: "CONFIRMED",
          explanation: "AI mistakenly tried to mark this confirmed.",
        },
      ],
      missingChecklist: [],
      vagueStatements: [],
      contradictions: [],
      questions: [],
      readinessNotes: "",
    };

    const { project, warnings } = buildVerifiedProjectFromAnalysis({
      projectName: "Bakery Test",
      clientName: "Test Client",
      category: "Website",
      originalMessage: BAKERY_MSG.content,
      raw,
      dataSource: "ai",
      modelUsed: "gemini-2.5-flash",
    });

    expect(project.requirements[0].status).toBe("CONFIRMED");
    expect(project.requirements[1].status).toBe("ASSUMED");
    expect(project.requirements[1].verification.downgraded).toBe(true);
    expect(warnings.length).toBe(1);
    expect(project.verificationSummary.downgradedToAssumed).toBe(1);
    expect(project.verificationSummary.verifiedConfirmed).toBe(1);
  });

  it("detects vague words deterministically even if AI omits them", () => {
    const merged = mergeRuleBasedVagueStatements(BAKERY_MSG, []);
    expect(merged.some((v) => v.term.toLowerCase() === "premium")).toBe(true);
  });
});

describe("Malformed AI response handling", () => {
  it("throws BriefReadyAiError on empty or invalid JSON text", () => {
    expect(() => parseJsonFromAiText("")).toThrow(BriefReadyAiError);
    expect(() => parseJsonFromAiText("not json at all {")).toThrow(
      BriefReadyAiError
    );
  });

  it("parses JSON wrapped in markdown fences cleanly", () => {
    const parsed = parseJsonFromAiText('```json\n{"ok": true}\n```');
    expect(parsed).toEqual({ ok: true });
  });

  it("rejects schema-invalid AI analysis payloads via Zod", () => {
    const bad = aiAnalysisResponseSchema.safeParse({
      summary: "Too short",
      requirements: [],
    });
    expect(bad.success).toBe(false);
  });
});

describe("Example Bakery demo brief & readiness honesty", () => {
  it("produces verified Confirmed, Missing, Vague, and payment question items", () => {
    const demo = createBakeryDemoProject();

    expect(demo.dataSource).toBe("demo");
    const confirmedTitles = demo.requirements
      .filter((r) => r.status === "CONFIRMED")
      .map((r) => r.title.toLowerCase());
    expect(confirmedTitles.some((t) => t.includes("bakery"))).toBe(true);
    expect(confirmedTitles.some((t) => t.includes("cake ordering"))).toBe(true);
    expect(confirmedTitles.some((t) => t.includes("diwali"))).toBe(true);

    // Every confirmed item must have passed verification
    for (const r of demo.requirements.filter((x) => x.status === "CONFIRMED")) {
      expect(r.verification.passed).toBe(true);
      expect(r.sourceQuote.length).toBeGreaterThanOrEqual(3);
    }

    const missingTitles = demo.requirements
      .filter((r) => r.status === "MISSING")
      .map((r) => r.title.toLowerCase());
    expect(missingTitles.some((t) => t.includes("page"))).toBe(true);
    expect(missingTitles.some((t) => t.includes("payment"))).toBe(true);
    expect(missingTitles.some((t) => t.includes("delivery"))).toBe(true);
    expect(missingTitles.some((t) => t.includes("content") || t.includes("image"))).toBe(true);
    expect(missingTitles.some((t) => t.includes("definition of done"))).toBe(true);

    expect(
      demo.vagueStatements.some((v) => v.term.toLowerCase().includes("premium"))
    ).toBe(true);

    expect(
      demo.questions.some(
        (q) =>
          q.question ===
          "Should customers pay online when ordering, or pay at pickup or delivery?"
      )
    ).toBe(true);

    // Must NOT declare project ready while missing items remain
    expect(demo.readiness.level).toBe("NOT_READY");
  });

  it("blocks READY_TO_START whenever conflicts or missing details remain", () => {
    const base = createBakeryDemoProject();
    const allSpecifiedChecklist = buildFullChecklist(
      base.missingChecklist.map((c) => ({
        key: c.key,
        status: "specified" as const,
        notes: "Agreed",
      }))
    );

    const conflictingAssessment = computeReadiness({
      requirements: [
        base.requirements[0],
        {
          ...base.requirements[1],
          status: "CONFLICTING",
        },
      ],
      missingChecklist: allSpecifiedChecklist,
      contradictions: [],
      questions: [],
      vagueStatements: [],
    });
    expect(conflictingAssessment.level).toBe("NOT_READY");

    const readyAssessment = computeReadiness({
      requirements: base.requirements.filter((r) => r.status === "CONFIRMED"),
      missingChecklist: allSpecifiedChecklist,
      contradictions: [],
      questions: [],
      vagueStatements: [],
    });
    expect(readyAssessment.level).toBe("READY_TO_START");
  });
});

describe("Client reply update verification & diff tracking", () => {
  it("refuses to confirm an existing assumption using only a quote from the ORIGINAL message", () => {
    const demo = createBakeryDemoProject();
    const premiumReq = demo.requirements.find((r) =>
      r.title.toLowerCase().includes("premium")
    )!;
    const paymentReq = demo.requirements.find((r) =>
      r.title.toLowerCase().includes("payment")
    )!;

    const rawUpdate: RawAiReplyUpdate = aiReplyUpdateResponseSchema.parse({
      updatedSummary:
        "Client confirmed online UPI payments and local pickup only.",
      changeOverview:
        "Client answered payment and pickup questions; premium design remains unclarified.",
      requirementUpdates: [
        {
          // Legitimately confirmed in the NEW reply
          existingId: paymentReq.id,
          changeType: "newly_confirmed",
          title: paymentReq.title,
          description: "Accept online payments via UPI or Razorpay.",
          category: "Integrations",
          proposedStatus: "CONFIRMED",
          sourceQuote: "pay online via UPI or Razorpay",
          quoteSource: "reply",
          explanation: "Explicitly confirmed in new client reply.",
        },
        {
          // INVALID: trying to cite original message to confirm an assumption!
          existingId: premiumReq.id,
          changeType: "newly_confirmed",
          title: premiumReq.title,
          description: "Trying to promote original vague wording.",
          category: "Design",
          proposedStatus: "CONFIRMED",
          sourceQuote: "Make it look premium.",
          quoteSource: "original",
          explanation: "Should be blocked by verifier.",
        },
        {
          // New contradiction introduced in reply
          existingId: null,
          changeType: "newly_conflicting",
          title: "Launch timeline conflict",
          description: "New reply pushes launch after Diwali.",
          category: "Deadline",
          proposedStatus: "CONFLICTING",
          sourceQuote: "launch after Diwali instead",
          quoteSource: "reply",
          conflictingQuote: "before Diwali",
          explanation: "Contradicts the original deadline statement.",
        },
      ],
      missingChecklist: demo.missingChecklist.map((c) => ({
        key: c.key,
        status: c.key === "integrations" ? "specified" : c.status,
        notes: c.notes,
      })),
      newVagueStatements: [],
      newContradictions: [
        {
          title: "Deadline mismatch",
          description: "Client shifted from before Diwali to after Diwali.",
          statementA: "before Diwali",
          statementASource: "original",
          statementB: "launch after Diwali instead",
          statementBSource: "reply",
          relatedRequirementIds: [],
        },
      ],
      updatedQuestions: [],
      resolvedQuestionIds: [demo.questions[0].id],
    });

    const { updatedProject, changeSummary, warnings } =
      applyVerifiedReplyUpdate({
        request: {
          projectName: demo.name,
          clientName: demo.clientName,
          category: demo.category,
          originalMessage: demo.originalMessage,
          messages: demo.messages,
          existingSummary: demo.summary,
          existingRequirements: demo.requirements,
          existingChecklist: demo.missingChecklist,
          existingVagueStatements: demo.vagueStatements,
          existingContradictions: demo.contradictions,
          existingQuestions: demo.questions,
          clientReply:
            "Customers should pay online via UPI or Razorpay. Actually, we will launch after Diwali instead.",
        },
        rawUpdate,
        modelUsed: "gemini-2.5-flash",
      });

    // Original message preserved verbatim
    expect(updatedProject.originalMessage).toBe(demo.originalMessage);
    expect(updatedProject.messages.length).toBe(2);

    // Payment IS newly confirmed from reply quote
    const updatedPayment = updatedProject.requirements.find(
      (r) => r.id === paymentReq.id
    )!;
    expect(updatedPayment.status).toBe("CONFIRMED");
    expect(updatedPayment.sourceQuote).toBe("pay online via UPI or Razorpay");
    expect(changeSummary.newlyConfirmed.length).toBe(1);

    // Premium assumption was NOT allowed to become CONFIRMED from original message!
    const updatedPremium = updatedProject.requirements.find(
      (r) => r.id === premiumReq.id
    )!;
    expect(updatedPremium.status).toBe("ASSUMED");
    expect(updatedPremium.verification.downgraded).toBe(true);
    expect(changeSummary.downgradedFromAiCount).toBe(1);
    expect(warnings.length).toBe(1);

    // Contradiction captured and blocks readiness
    expect(changeSummary.newlyConflicting.length).toBe(1);
    expect(updatedProject.contradictions.length).toBe(1);
    expect(updatedProject.contradictions[0].verifiedA).toBe(true);
    expect(updatedProject.contradictions[0].verifiedB).toBe(true);
    expect(updatedProject.readiness.level).toBe("NOT_READY");

    // Answered question marked resolved
    expect(
      updatedProject.questions.find((q) => q.id === demo.questions[0].id)
        ?.answered
    ).toBe(true);
  });
});

describe("Persistence & manual editing", () => {
  it("saves, reloads, edits, and deletes projects safely in storage", () => {
    const storage = createMemoryStorage();
    const demo = createBakeryDemoProject();

    expect(loadProjects(storage)).toEqual([]);

    upsertProject(demo, storage);
    const loaded = getProjectById(demo.id, storage);
    expect(loaded?.name).toBe(demo.name);

    const renamed = recalculateProjectState({
      ...demo,
      name: "Renamed Bakery Brief",
    });
    upsertProject(renamed, storage);
    expect(getProjectById(demo.id, storage)?.name).toBe("Renamed Bakery Brief");

    deleteProjectById(demo.id, storage);
    expect(loadProjects(storage)).toEqual([]);
  });

  it("handles corrupted JSON or invalid saved records without crashing", () => {
    const storage = createMemoryStorage();
    storage.setItem(STORAGE_KEY, "{broken json");
    expect(loadProjects(storage)).toEqual([]);

    storage.setItem(STORAGE_KEY, JSON.stringify([{ bogus: true }, 42, null]));
    expect(loadProjects(storage)).toEqual([]);
  });

  it("enforces quote verification when manually switching a requirement to CONFIRMED", () => {
    const demo = createBakeryDemoProject();
    const failCheck = verifyRequirementStatus({
      proposedStatus: "CONFIRMED",
      sourceQuote: "Client totally agreed to free hosting forever",
      allowedMessages: demo.messages,
      manuallyVerified: true,
    });
    expect(failCheck.passed).toBe(false);
    expect(failCheck.finalStatus).toBe("ASSUMED");

    const passCheck = verifyRequirementStatus({
      proposedStatus: "CONFIRMED",
      sourceQuote: "Need a website for my bakery",
      allowedMessages: demo.messages,
      manuallyVerified: true,
    });
    expect(passCheck.passed).toBe(true);
    expect(passCheck.finalStatus).toBe("CONFIRMED");
  });
});

describe("PDF Export", () => {
  it("generates a real multi-page-capable PDF document with sanitized text", () => {
    expect(sanitizePdfText("Budget ₹35,000 — “premium”")).toBe(
      'Budget INR 35,000 - "premium"'
    );

    const demo = createBakeryDemoProject();
    const doc = buildBriefPdfDocument(demo);
    expect(doc.getNumberOfPages()).toBeGreaterThanOrEqual(1);
    const pdfArrayBuffer = doc.output("arraybuffer");
    expect(pdfArrayBuffer.byteLength).toBeGreaterThan(2000);
    // Verify PDF magic header %PDF-
    const header = new TextDecoder().decode(
      new Uint8Array(pdfArrayBuffer).slice(0, 5)
    );
    expect(header).toBe("%PDF-");
  });
});
