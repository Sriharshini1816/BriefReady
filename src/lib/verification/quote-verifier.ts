import type {
  ClientMessage,
  QuoteVerification,
  RequirementStatus,
  VagueStatement,
} from "@/types/brief";
import { createId } from "@/lib/utils";

export interface QuoteMatchResult {
  found: boolean;
  matchType: "exact" | "normalized_exact" | "none";
  matchedStart: number;
  matchedEnd: number;
  matchedText: string;
}

/**
 * Strips outer whitespace and a single pair of wrapping quotation marks
 * that LLMs occasionally add around a verbatim excerpt.
 */
export function cleanCandidateQuote(rawQuote: string): string {
  let q = rawQuote.trim();
  const pairs: Array<[string, string]> = [
    ['"', '"'],
    ["\u201c", "\u201d"],
    ["'", "'"],
    ["\u2018", "\u2019"],
  ];
  for (const [open, close] of pairs) {
    if (q.length >= open.length + close.length + 1 && q.startsWith(open) && q.endsWith(close)) {
      q = q.slice(open.length, q.length - close.length).trim();
      break;
    }
  }
  return q;
}

interface NormalizedMap {
  normalized: string;
  origStarts: number[];
  origEnds: number[];
}

/**
 * Builds a whitespace-collapsed, smart-punctuation-normalized copy of `text`
 * while preserving exact character index offsets into the original string.
 * Does NOT drop words, alter wording, or perform fuzzy/semantic matching.
 */
function buildNormalizedMap(text: string): NormalizedMap {
  const chars: string[] = [];
  const origStarts: number[] = [];
  const origEnds: number[] = [];
  let inWhitespace = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (/\s/.test(ch)) {
      if (chars.length === 0) continue; // ignore leading whitespace
      if (!inWhitespace) {
        chars.push(" ");
        origStarts.push(i);
        origEnds.push(i + 1);
        inWhitespace = true;
      } else {
        origEnds[origEnds.length - 1] = i + 1;
      }
      continue;
    }

    inWhitespace = false;
    let mapped = ch;
    if (ch === "\u2018" || ch === "\u2019" || ch === "\u02bc") {
      mapped = "'";
    } else if (ch === "\u201c" || ch === "\u201d") {
      mapped = '"';
    } else if (ch === "\u2013" || ch === "\u2014") {
      mapped = "-";
    } else {
      mapped = ch.toLowerCase();
    }

    chars.push(mapped);
    origStarts.push(i);
    origEnds.push(i + 1);
  }

  // Trim trailing whitespace entry
  while (chars.length > 0 && chars[chars.length - 1] === " ") {
    chars.pop();
    origStarts.pop();
    origEnds.pop();
  }

  return {
    normalized: chars.join(""),
    origStarts,
    origEnds,
  };
}

const MIN_QUOTE_LENGTH = 3;

function isWordChar(ch: string | undefined): boolean {
  if (!ch) return false;
  return /[a-zA-Z0-9]/.test(ch);
}

/**
 * Deterministic verification: checks whether `candidateQuote` actually exists
 * verbatim in `sourceText`.
 *
 * Rules:
 * 1. Empty / whitespace-only / under 3-character quotes always fail.
 * 2. Exact substring match is checked first.
 * 3. Only if exact match fails, a strictly verbatim whitespace + quote-style + case
 *    normalized match is attempted (every word and punctuation mark must still match).
 *    No fuzzy/edit-distance/semantic matching is ever performed.
 * 4. For very short quotes (< 6 chars), word boundaries are enforced so substrings
 *    like "pay" cannot match inside "display".
 */
export function findExactQuoteInText(
  sourceText: string,
  rawQuote: string
): QuoteMatchResult {
  const empty: QuoteMatchResult = {
    found: false,
    matchType: "none",
    matchedStart: -1,
    matchedEnd: -1,
    matchedText: "",
  };

  if (!sourceText || !rawQuote) return empty;

  const cleaned = cleanCandidateQuote(rawQuote);
  if (cleaned.length < MIN_QUOTE_LENGTH) return empty;

  // 1. Strict exact substring check
  let searchFrom = 0;
  while (searchFrom <= sourceText.length - cleaned.length) {
    const idx = sourceText.indexOf(cleaned, searchFrom);
    if (idx === -1) break;
    const end = idx + cleaned.length;
    if (
      cleaned.length >= 6 ||
      (!isWordChar(sourceText[idx - 1]) && !isWordChar(sourceText[end]))
    ) {
      return {
        found: true,
        matchType: "exact",
        matchedStart: idx,
        matchedEnd: end,
        matchedText: sourceText.slice(idx, end),
      };
    }
    searchFrom = idx + 1;
  }

  // 2. Strict wording match ignoring only repeated whitespace, curly quotes/dashes, and letter case
  const sourceMap = buildNormalizedMap(sourceText);
  const quoteMap = buildNormalizedMap(cleaned);
  if (quoteMap.normalized.length < MIN_QUOTE_LENGTH) return empty;

  let normFrom = 0;
  while (normFrom <= sourceMap.normalized.length - quoteMap.normalized.length) {
    const normIdx = sourceMap.normalized.indexOf(quoteMap.normalized, normFrom);
    if (normIdx === -1) break;
    const normEnd = normIdx + quoteMap.normalized.length;
    const origStart = sourceMap.origStarts[normIdx];
    const origEnd = sourceMap.origEnds[normEnd - 1];

    if (
      quoteMap.normalized.length >= 6 ||
      (!isWordChar(sourceText[origStart - 1]) && !isWordChar(sourceText[origEnd]))
    ) {
      return {
        found: true,
        matchType: "normalized_exact",
        matchedStart: origStart,
        matchedEnd: origEnd,
        matchedText: sourceText.slice(origStart, origEnd),
      };
    }
    normFrom = normIdx + 1;
  }

  return empty;
}

/**
 * Checks whether a candidate quote exists in any of the provided messages.
 * Returns the first matching message and exact character offsets.
 */
export function findQuoteInMessages(
  messages: ClientMessage[],
  rawQuote: string,
  preferredMessageId?: string
): QuoteMatchResult & { messageId: string | null } {
  const ordered = preferredMessageId
    ? [
        ...messages.filter((m) => m.id === preferredMessageId),
        ...messages.filter((m) => m.id !== preferredMessageId),
      ]
    : messages;

  for (const msg of ordered) {
    const match = findExactQuoteInText(msg.content, rawQuote);
    if (match.found) {
      return {
        ...match,
        messageId: msg.id,
      };
    }
  }

  return {
    found: false,
    matchType: "none",
    matchedStart: -1,
    matchedEnd: -1,
    matchedText: "",
    messageId: null,
  };
}

/**
 * FUNDAMENTAL RULE: NO QUOTE, NO CONFIRMATION.
 *
 * Deterministically verifies an AI-proposed or user-edited requirement status
 * against the allowed source messages. The AI is NEVER allowed to grant
 * CONFIRMED status directly.
 */
export function verifyRequirementStatus(params: {
  proposedStatus: RequirementStatus;
  sourceQuote: string;
  allowedMessages: ClientMessage[];
  preferredMessageId?: string;
  manuallyVerified?: boolean;
  verifiedAt?: string;
}): QuoteVerification {
  const {
    proposedStatus,
    sourceQuote,
    allowedMessages,
    preferredMessageId,
    manuallyVerified = false,
    verifiedAt = new Date().toISOString(),
  } = params;

  const cleanedQuote = cleanCandidateQuote(sourceQuote);

  if (proposedStatus === "CONFIRMED") {
    if (!cleanedQuote || cleanedQuote.length < MIN_QUOTE_LENGTH) {
      return {
        passed: false,
        matchType: "none",
        originalCandidateStatus: "CONFIRMED",
        finalStatus: "ASSUMED",
        downgraded: true,
        matchedMessageId: null,
        matchedStart: -1,
        matchedEnd: -1,
        matchedText: "",
        reason:
          "Downgraded to Assumed: No valid supporting quotation (minimum 3 characters) was provided to confirm this requirement.",
        verifiedAt,
        manuallyVerified,
      };
    }

    const match = findQuoteInMessages(
      allowedMessages,
      cleanedQuote,
      preferredMessageId
    );

    if (match.found) {
      return {
        passed: true,
        matchType: match.matchType,
        originalCandidateStatus: "CONFIRMED",
        finalStatus: "CONFIRMED",
        downgraded: false,
        matchedMessageId: match.messageId,
        matchedStart: match.matchedStart,
        matchedEnd: match.matchedEnd,
        matchedText: match.matchedText,
        reason:
          match.matchType === "exact"
            ? "Verified: Exact quotation matched verbatim in the client message."
            : "Verified: Exact wording matched in the client message (whitespace/case/quote-style normalized).",
        verifiedAt,
        manuallyVerified,
      };
    }

    return {
      passed: false,
      matchType: "none",
      originalCandidateStatus: "CONFIRMED",
      finalStatus: "ASSUMED",
      downgraded: true,
      matchedMessageId: null,
      matchedStart: -1,
      matchedEnd: -1,
      matchedText: "",
      reason:
        "Downgraded to Assumed: The supplied quotation does not appear verbatim in the authorized client message(s).",
      verifiedAt,
      manuallyVerified,
    };
  }

  // Non-confirmed statuses (ASSUMED, MISSING, CONFLICTING):
  // still verify any supplied quote for evidence transparency, without ever promoting to CONFIRMED.
  if (cleanedQuote.length >= MIN_QUOTE_LENGTH) {
    const match = findQuoteInMessages(
      allowedMessages,
      cleanedQuote,
      preferredMessageId
    );
    if (match.found) {
      return {
        passed: true,
        matchType: match.matchType,
        originalCandidateStatus: proposedStatus,
        finalStatus: proposedStatus,
        downgraded: false,
        matchedMessageId: match.messageId,
        matchedStart: match.matchedStart,
        matchedEnd: match.matchedEnd,
        matchedText: match.matchedText,
        reason: "Evidence quotation verified in client message.",
        verifiedAt,
        manuallyVerified,
      };
    }

    return {
      passed: false,
      matchType: "none",
      originalCandidateStatus: proposedStatus,
      finalStatus: proposedStatus,
      downgraded: false,
      matchedMessageId: null,
      matchedStart: -1,
      matchedEnd: -1,
      matchedText: "",
      reason: "Referenced quotation was not found verbatim in the client message(s).",
      verifiedAt,
      manuallyVerified,
    };
  }

  return {
    passed: true,
    matchType: "not_required",
    originalCandidateStatus: proposedStatus,
    finalStatus: proposedStatus,
    downgraded: false,
    matchedMessageId: null,
    matchedStart: -1,
    matchedEnd: -1,
    matchedText: "",
    reason:
      proposedStatus === "MISSING"
        ? "No quotation required for missing requirements."
        : "No verified client quotation attached.",
    verifiedAt,
    manuallyVerified,
  };
}

/**
 * Deterministic lexicon scan for vague, subjective terms commonly used in
 * incomplete client briefs. Guarantees vague wording is never silently missed.
 */
const VAGUE_TERM_RULES: Array<{
  term: string;
  pattern: RegExp;
  reason: string;
  suggestedClarification: string;
}> = [
  {
    term: "premium",
    pattern: /\bpremium\b/i,
    reason:
      "'Premium' is subjective and can mean minimalist editorial design, dark luxury styling, custom photography, animations, or high-end typography.",
    suggestedClarification:
      "Could you share 2–3 reference websites that capture the exact premium look you want?",
  },
  {
    term: "modern",
    pattern: /\bmodern\b/i,
    reason:
      "'Modern' varies widely between clients (bold SaaS, clean brutalism, airy minimal, glassmorphism, etc.) and needs concrete visual benchmarks.",
    suggestedClarification:
      "What specific visual style or example sites represent 'modern' to your brand?",
  },
  {
    term: "attractive",
    pattern: /\battractive\b/i,
    reason:
      "'Attractive' does not define color palette, layout density, typography, imagery style, or brand tone.",
    suggestedClarification:
      "Which brand colors, fonts, or competitor websites best match the visual feel you find attractive?",
  },
  {
    term: "user-friendly",
    pattern: /\buser[- ]friendly\b/i,
    reason:
      "'User-friendly' has no measurable acceptance criteria without specifying key user journeys, device priorities, or accessibility requirements.",
    suggestedClarification:
      "Which user flows matter most (e.g., mobile checkout in 3 steps, accessibility/WCAG compliance, guest ordering)?",
  },
  {
    term: "fast",
    pattern: /\bfast\b/i,
    reason:
      "'Fast' lacks a measurable performance target, hosting environment, or Core Web Vitals expectation.",
    suggestedClarification:
      "Do you have a specific load-speed or Lighthouse/Core Web Vitals target (e.g., under 2s on mobile)?",
  },
  {
    term: "professional",
    pattern: /\bprofessional\b/i,
    reason:
      "'Professional' depends heavily on industry conventions—a corporate law firm looks very different from a boutique agency or local business.",
    suggestedClarification:
      "Do you have brand guidelines or 2 reference sites in your industry that represent the level of polish you expect?",
  },
  {
    term: "simple",
    pattern: /\bsimple\b/i,
    reason:
      "'Simple' often hides differing expectations about how many pages, features, and states are actually included.",
    suggestedClarification:
      "Can you list the exact pages and must-have features you consider part of a 'simple' first version?",
  },
  {
    term: "clean",
    pattern: /\bclean\b/i,
    reason:
      "'Clean' can mean generous whitespace, limited colors, or fewer UI elements—which affects layout and content density.",
    suggestedClarification:
      "Could you share an example site whose layout and content density feel right to you?",
  },
  {
    term: "scalable",
    pattern: /\bscalable\b/i,
    reason:
      "'Scalable' requires knowing expected traffic, data volume, or future features to avoid over- or under-engineering.",
    suggestedClarification:
      "What expected user/traffic volume and future features should the architecture be prepared for in year one?",
  },
  {
    term: "high-quality",
    pattern: /\bhigh[- ]quality\b/i,
    reason:
      "'High-quality' does not define concrete standards for copywriting, photography, testing, or design revisions.",
    suggestedClarification:
      "What deliverables or quality standards define completion (e.g., supplied photography, QA checklist, browser support)?",
  },
];

function extractSentenceSnippet(text: string, start: number, end: number): string {
  const snippetStart = Math.max(0, start - 35);
  const snippetEnd = Math.min(text.length, end + 45);
  let sliceStart = snippetStart;
  let sliceEnd = snippetEnd;

  // Snap outward to nearest word or sentence boundary when possible
  while (sliceStart > 0 && !/[\s.!?\n]/.test(text[sliceStart - 1])) {
    sliceStart--;
  }
  while (sliceEnd < text.length && !/[\s.!?\n]/.test(text[sliceEnd])) {
    sliceEnd++;
  }
  return text.slice(sliceStart, sliceEnd).trim();
}

export function mergeRuleBasedVagueStatements(
  message: ClientMessage,
  existing: VagueStatement[]
): VagueStatement[] {
  const seenTerms = new Set(existing.map((v) => v.term.toLowerCase()));
  const additions: VagueStatement[] = [];

  for (const rule of VAGUE_TERM_RULES) {
    if (seenTerms.has(rule.term.toLowerCase())) continue;
    const match = rule.pattern.exec(message.content);
    if (!match || match.index === undefined) continue;

    const quote = extractSentenceSnippet(
      message.content,
      match.index,
      match.index + match[0].length
    );
    const verifiedMatch = findExactQuoteInText(message.content, quote);

    additions.push({
      id: createId("vague"),
      term: match[0],
      quote: verifiedMatch.found ? verifiedMatch.matchedText : match[0],
      sourceMessageId: message.id,
      reason: rule.reason,
      suggestedClarification: rule.suggestedClarification,
      verified: verifiedMatch.found,
      matchedStart: verifiedMatch.found ? verifiedMatch.matchedStart : match.index,
      matchedEnd: verifiedMatch.found
        ? verifiedMatch.matchedEnd
        : match.index + match[0].length,
      detectedBy: "rule",
    });
    seenTerms.add(rule.term.toLowerCase());
  }

  return [...existing, ...additions];
}
