import { jsPDF } from "jspdf";
import type { BriefProject, RequirementItem } from "@/types/brief";
import { formatDate, formatDateTime, sortQuestionsByPriority } from "@/lib/utils";

/**
 * Normalizes non-WinAnsi Unicode characters so jsPDF's built-in Helvetica font
 * always renders clean, crisp text without garbled glyphs.
 */
export function sanitizePdfText(input: string): string {
  return (input || "")
    .replace(/\u20B9/g, "INR ")
    .replace(/\u20AC/g, "EUR ")
    .replace(/\u00A3/g, "GBP ")
    .replace(/[\u2018\u2019\u02BC]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/\u2026/g, "...")
    .replace(/\u2022/g, "-")
    .replace(/\u00A0/g, " ")
    .replace(/[^\x09\x0A\x0D\x20-\x7E\xA0-\xFF]/g, "");
}

const COLORS = {
  navy: [15, 23, 42] as [number, number, number],
  indigo: [79, 70, 229] as [number, number, number],
  slate: [71, 85, 105] as [number, number, number],
  muted: [100, 116, 139] as [number, number, number],
  border: [226, 232, 240] as [number, number, number],
  lavender: [245, 243, 255] as [number, number, number],
  confirmed: [21, 128, 61] as [number, number, number],
  confirmedBg: [240, 253, 244] as [number, number, number],
  assumed: [180, 83, 9] as [number, number, number],
  assumedBg: [255, 251, 235] as [number, number, number],
  missing: [185, 28, 28] as [number, number, number],
  missingBg: [254, 242, 242] as [number, number, number],
  conflicting: [109, 40, 217] as [number, number, number],
  conflictingBg: [245, 243, 255] as [number, number, number],
};

function getStatusColor(status: RequirementItem["status"]): {
  fg: [number, number, number];
  bg: [number, number, number];
} {
  switch (status) {
    case "CONFIRMED":
      return { fg: COLORS.confirmed, bg: COLORS.confirmedBg };
    case "ASSUMED":
      return { fg: COLORS.assumed, bg: COLORS.assumedBg };
    case "MISSING":
      return { fg: COLORS.missing, bg: COLORS.missingBg };
    case "CONFLICTING":
      return { fg: COLORS.conflicting, bg: COLORS.conflictingBg };
  }
}

export function buildBriefPdfDocument(project: BriefProject): jsPDF {
  const doc = new jsPDF({
    orientation: "portrait",
    unit: "pt",
    format: "a4",
  });

  const pageWidth = doc.internal.pageSize.getWidth();
  const pageHeight = doc.internal.pageSize.getHeight();
  const marginX = 44;
  const contentWidth = pageWidth - marginX * 2;
  const bottomLimit = pageHeight - 54;
  let y = 0;

  const ensureSpace = (neededHeight: number) => {
    if (y + neededHeight > bottomLimit) {
      doc.addPage();
      y = 48;
    }
  };

  const drawSectionTitle = (title: string, subtitle?: string) => {
    ensureSpace(46);
    y += 12;
    doc.setFillColor(...COLORS.indigo);
    doc.rect(marginX, y, 3, 14, "F");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(13);
    doc.setTextColor(...COLORS.navy);
    doc.text(sanitizePdfText(title), marginX + 10, y + 11.5);
    y += 20;
    if (subtitle) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.muted);
      const lines = doc.splitTextToSize(sanitizePdfText(subtitle), contentWidth);
      doc.text(lines, marginX, y);
      y += lines.length * 12 + 4;
    }
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.75);
    doc.line(marginX, y, pageWidth - marginX, y);
    y += 12;
  };

  const writeWrappedParagraph = (
    text: string,
    options?: {
      fontSize?: number;
      color?: [number, number, number];
      bold?: boolean;
      indent?: number;
      lineHeight?: number;
    }
  ) => {
    const fontSize = options?.fontSize ?? 9.5;
    const lineHeight = options?.lineHeight ?? fontSize * 1.4;
    const indent = options?.indent ?? 0;
    doc.setFont("helvetica", options?.bold ? "bold" : "normal");
    doc.setFontSize(fontSize);
    doc.setTextColor(...(options?.color ?? COLORS.slate));
    const lines = doc.splitTextToSize(
      sanitizePdfText(text),
      contentWidth - indent
    );
    for (const line of lines) {
      ensureSpace(lineHeight + 2);
      doc.text(line, marginX + indent, y);
      y += lineHeight;
    }
  };

  // --- Brand Header Banner ---
  doc.setFillColor(...COLORS.lavender);
  doc.rect(0, 0, pageWidth, 128, "F");
  doc.setFillColor(...COLORS.indigo);
  doc.rect(0, 0, pageWidth, 5, "F");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...COLORS.indigo);
  doc.text("BRIEFREADY  |  PROJECT REQUIREMENT BRIEF", marginX, 34);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(8.5);
  doc.setTextColor(...COLORS.muted);
  const sourceBadge =
    project.dataSource === "demo"
      ? "DATA SOURCE: BUILT-IN SAMPLE DEMO"
      : `DATA SOURCE: GEMINI AI (${project.modelUsed ?? "verified"})`;
  doc.text(sanitizePdfText(sourceBadge), pageWidth - marginX, 34, {
    align: "right",
  });

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...COLORS.navy);
  const titleLines = doc.splitTextToSize(
    sanitizePdfText(project.name),
    contentWidth
  );
  doc.text(titleLines.slice(0, 2), marginX, 62);

  const metaY = titleLines.length > 1 ? 104 : 88;
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9.5);
  doc.setTextColor(...COLORS.slate);
  doc.text(
    sanitizePdfText(
      `Client: ${project.clientName || "Not specified"}   |   Category: ${project.category}   |   Updated: ${formatDate(project.updatedAt)}`
    ),
    marginX,
    metaY
  );
  doc.setFont("helvetica", "bold");
  doc.setTextColor(...COLORS.indigo);
  doc.text("Rule: No Quote, No Confirmation", marginX, metaY + 16);

  y = 148;

  // --- Readiness Box & KPIs ---
  const readinessFg =
    project.readiness.level === "READY_TO_START"
      ? COLORS.confirmed
      : project.readiness.level === "NEEDS_CLARIFICATION"
      ? COLORS.assumed
      : COLORS.missing;
  const readinessBg =
    project.readiness.level === "READY_TO_START"
      ? COLORS.confirmedBg
      : project.readiness.level === "NEEDS_CLARIFICATION"
      ? COLORS.assumedBg
      : COLORS.missingBg;

  doc.setFillColor(...readinessBg);
  doc.setDrawColor(...readinessFg);
  doc.setLineWidth(0.75);
  doc.roundedRect(marginX, y, contentWidth, 64, 6, 6, "FD");

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...readinessFg);
  doc.text(
    sanitizePdfText(
      `Readiness Status: ${project.readiness.label}  (${project.readiness.score}/100)`
    ),
    marginX + 14,
    y + 22
  );
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...COLORS.navy);
  const readyLines = doc.splitTextToSize(
    sanitizePdfText(project.readiness.summary),
    contentWidth - 28
  );
  doc.text(readyLines.slice(0, 2), marginX + 14, y + 38);
  y += 78;

  // KPI strip
  const kpis = [
    { label: "Total", value: project.readiness.counts.total, color: COLORS.navy },
    {
      label: "Confirmed",
      value: project.readiness.counts.confirmed,
      color: COLORS.confirmed,
    },
    {
      label: "Assumed",
      value: project.readiness.counts.assumed,
      color: COLORS.assumed,
    },
    {
      label: "Missing",
      value: project.readiness.counts.missing,
      color: COLORS.missing,
    },
    {
      label: "Conflicting",
      value: project.readiness.counts.conflicting,
      color: COLORS.conflicting,
    },
  ];
  const kpiGap = 8;
  const kpiW = (contentWidth - kpiGap * (kpis.length - 1)) / kpis.length;
  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiW + kpiGap);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(...COLORS.border);
    doc.roundedRect(x, y, kpiW, 44, 5, 5, "FD");
    doc.setFont("helvetica", "bold");
    doc.setFontSize(14);
    doc.setTextColor(...kpi.color);
    doc.text(String(kpi.value), x + kpiW / 2, y + 21, { align: "center" });
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(kpi.label, x + kpiW / 2, y + 34, { align: "center" });
  });
  y += 60;

  // --- Project Summary ---
  drawSectionTitle("Project Summary");
  writeWrappedParagraph(project.summary, { fontSize: 10, color: COLORS.navy });
  y += 4;

  // --- Verification Integrity ---
  writeWrappedParagraph(
    `Verification audit: ${project.verificationSummary.verifiedConfirmed} verified confirmed, ${project.verificationSummary.downgradedToAssumed} AI confirmation candidate(s) downgraded to Assumed after failing verbatim quote check.`,
    { fontSize: 8.5, color: COLORS.muted }
  );
  y += 6;

  // Helper to render requirement groups
  const renderRequirementGroup = (
    title: string,
    subtitle: string,
    items: RequirementItem[]
  ) => {
    drawSectionTitle(`${title} (${items.length})`, subtitle);
    if (items.length === 0) {
      writeWrappedParagraph("None recorded in this section.", {
        fontSize: 9.5,
        color: COLORS.muted,
      });
      y += 6;
      return;
    }

    for (const req of items) {
      const style = getStatusColor(req.status);
      const descLines = doc.splitTextToSize(
        sanitizePdfText(req.description),
        contentWidth - 24
      );
      const quoteLines = req.sourceQuote
        ? doc.splitTextToSize(
            sanitizePdfText(`Quote: "${req.sourceQuote}"`),
            contentWidth - 28
          )
        : [];
      const explLines = doc.splitTextToSize(
        sanitizePdfText(`Note: ${req.explanation}`),
        contentWidth - 24
      );
      const cardHeight =
        34 +
        descLines.length * 12 +
        (quoteLines.length > 0 ? quoteLines.length * 12 + 8 : 0) +
        explLines.length * 11 +
        10;

      ensureSpace(cardHeight + 10);

      doc.setFillColor(255, 255, 255);
      doc.setDrawColor(...COLORS.border);
      doc.roundedRect(marginX, y, contentWidth, cardHeight, 5, 5, "FD");
      doc.setFillColor(...style.fg);
      doc.rect(marginX, y + 6, 3, cardHeight - 12, "F");

      // Header row
      doc.setFont("helvetica", "bold");
      doc.setFontSize(10);
      doc.setTextColor(...COLORS.navy);
      doc.text(sanitizePdfText(req.title), marginX + 12, y + 18);

      doc.setFont("helvetica", "bold");
      doc.setFontSize(7.5);
      doc.setTextColor(...style.fg);
      doc.text(
        sanitizePdfText(`${req.status}  |  ${req.category}`),
        pageWidth - marginX - 10,
        y + 18,
        { align: "right" }
      );

      let cy = y + 32;
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...COLORS.slate);
      doc.text(descLines, marginX + 12, cy);
      cy += descLines.length * 12 + 2;

      if (quoteLines.length > 0) {
        doc.setFillColor(...style.bg);
        doc.roundedRect(
          marginX + 12,
          cy - 8,
          contentWidth - 24,
          quoteLines.length * 12 + 6,
          3,
          3,
          "F"
        );
        doc.setFont("helvetica", "italic");
        doc.setFontSize(8.5);
        doc.setTextColor(...style.fg);
        doc.text(quoteLines, marginX + 16, cy + 2);
        cy += quoteLines.length * 12 + 10;
      }

      doc.setFont("helvetica", "normal");
      doc.setFontSize(8.2);
      doc.setTextColor(...COLORS.muted);
      doc.text(explLines, marginX + 12, cy);

      y += cardHeight + 10;
    }
  };

  renderRequirementGroup(
    "Confirmed Requirements",
    "Every item below passed programmatic verbatim quote verification against a client message.",
    project.requirements.filter((r) => r.status === "CONFIRMED")
  );

  renderRequirementGroup(
    "Assumptions (Unconfirmed)",
    "Items inferred as reasonable defaults or downgraded due to missing/unverified quotes.",
    project.requirements.filter((r) => r.status === "ASSUMED")
  );

  renderRequirementGroup(
    "Missing Information",
    "Important project details that have not been specified yet.",
    project.requirements.filter((r) => r.status === "MISSING")
  );

  renderRequirementGroup(
    "Conflicting Information",
    "Statements that contradict each other and must be resolved before starting work.",
    project.requirements.filter((r) => r.status === "CONFLICTING")
  );

  // --- Checklist ---
  drawSectionTitle(
    "Completeness Checklist",
    "Nine standard website and web-application scoping areas."
  );
  for (const item of project.missingChecklist) {
    ensureSpace(32);
    const statusLabel =
      item.status === "specified"
        ? "SPECIFIED"
        : item.status === "needs_clarification"
        ? "NEEDS CLARIFICATION"
        : "NOT SPECIFIED";
    const statusColor =
      item.status === "specified"
        ? COLORS.confirmed
        : item.status === "needs_clarification"
        ? COLORS.assumed
        : COLORS.missing;

    doc.setFont("helvetica", "bold");
    doc.setFontSize(9.5);
    doc.setTextColor(...COLORS.navy);
    doc.text(sanitizePdfText(item.label), marginX, y);
    doc.setFont("helvetica", "bold");
    doc.setFontSize(8);
    doc.setTextColor(...statusColor);
    doc.text(statusLabel, pageWidth - marginX, y, { align: "right" });
    y += 12;
    if (item.notes) {
      writeWrappedParagraph(item.notes, {
        fontSize: 8.5,
        color: COLORS.muted,
        indent: 0,
      });
    }
    doc.setDrawColor(...COLORS.border);
    doc.line(marginX, y + 2, pageWidth - marginX, y + 2);
    y += 12;
  }

  // --- Vague Phrases ---
  if (project.vagueStatements.length > 0) {
    drawSectionTitle(
      "Vague Phrases Requiring Clarification",
      "Subjective language that needs concrete acceptance criteria or visual references."
    );
    for (const v of project.vagueStatements) {
      ensureSpace(36);
      writeWrappedParagraph(`"${v.term}" - quote: "${v.quote}"`, {
        fontSize: 9.5,
        color: COLORS.navy,
        bold: true,
      });
      writeWrappedParagraph(`${v.reason} Ask: ${v.suggestedClarification}`, {
        fontSize: 8.5,
        color: COLORS.slate,
        indent: 10,
      });
      y += 6;
    }
  }

  // --- Prioritized Questions ---
  drawSectionTitle(
    "Prioritized Client Questions",
    "Ready to send to the client, ordered High to Low priority."
  );
  const sortedQuestions = sortQuestionsByPriority(project.questions);
  if (sortedQuestions.length === 0) {
    writeWrappedParagraph("No open clarification questions.", {
      color: COLORS.muted,
    });
  } else {
    sortedQuestions.forEach((q, idx) => {
      ensureSpace(38);
      const pColor =
        q.priority === "High"
          ? COLORS.missing
          : q.priority === "Medium"
          ? COLORS.assumed
          : COLORS.muted;
      writeWrappedParagraph(
        `${idx + 1}. [${q.priority.toUpperCase()}${q.answered ? " - ANSWERED" : ""}] ${q.question}`,
        { fontSize: 9.5, color: COLORS.navy, bold: true }
      );
      writeWrappedParagraph(`Why it matters: ${q.reason}`, {
        fontSize: 8.3,
        color: pColor,
        indent: 14,
      });
      y += 6;
    });
  }

  // --- Change History ---
  drawSectionTitle(
    "Conversation & Change History",
    "Audit trail of original message, client replies, and brief updates."
  );
  for (const entry of project.changeHistory) {
    ensureSpace(30);
    writeWrappedParagraph(
      `${formatDateTime(entry.timestamp)}  |  ${entry.type.replaceAll("_", " ").toUpperCase()} (${entry.dataSource})`,
      { fontSize: 8.5, color: COLORS.indigo, bold: true }
    );
    writeWrappedParagraph(entry.summary, {
      fontSize: 9,
      color: COLORS.slate,
      indent: 8,
    });
    if (entry.diff) {
      writeWrappedParagraph(
        `Diff: +${entry.diff.newlyConfirmed.length} newly confirmed, +${entry.diff.newlyAdded.length} added, +${entry.diff.newlyMissing.length} missing, +${entry.diff.newlyConflicting.length} conflicting, ${entry.diff.unchangedCount} unchanged.`,
        { fontSize: 8.2, color: COLORS.muted, indent: 8 }
      );
    }
    y += 6;
  }

  // --- Original Message Appendix ---
  drawSectionTitle("Preserved Source Messages");
  for (const msg of project.messages) {
    writeWrappedParagraph(
      `${msg.label} (${formatDateTime(msg.timestamp)}):`,
      { fontSize: 9, color: COLORS.navy, bold: true }
    );
    writeWrappedParagraph(msg.content, {
      fontSize: 9,
      color: COLORS.slate,
      indent: 10,
    });
    y += 8;
  }

  // --- Footers with Page Numbers ---
  const totalPages = doc.getNumberOfPages();
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);
    doc.setDrawColor(...COLORS.border);
    doc.setLineWidth(0.5);
    doc.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(...COLORS.muted);
    doc.text(
      sanitizePdfText(
        `BriefReady by TwinTech  |  ${project.name}  |  No Quote, No Confirmation`
      ),
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 22, {
      align: "right",
    });
  }

  return doc;
}

export function downloadBriefPdf(project: BriefProject): void {
  const doc = buildBriefPdfDocument(project);
  const slug = project.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 60);
  doc.save(`briefready-${slug || "project-brief"}.pdf`);
}
