import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import type { ClientQuestion, QuestionPriority } from "@/types/brief";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function createId(prefix: string): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}-${crypto.randomUUID().slice(0, 8)}`;
  }
  return `${prefix}-${Math.random().toString(36).slice(2, 10)}`;
}

export function formatDate(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatDateTime(iso: string): string {
  try {
    return new Intl.DateTimeFormat("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "numeric",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

const PRIORITY_RANK: Record<QuestionPriority, number> = {
  High: 0,
  Medium: 1,
  Low: 2,
};

export function sortQuestionsByPriority(questions: ClientQuestion[]): ClientQuestion[] {
  return [...questions].sort((a, b) => {
    const rankDiff = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
    if (rankDiff !== 0) return rankDiff;
    return Number(a.answered) - Number(b.answered);
  });
}

export function formatQuestionsForClipboard(
  projectName: string,
  questions: ClientQuestion[]
): string {
  const sorted = sortQuestionsByPriority(questions);
  const lines = [
    `Clarification Questions — ${projectName}`,
    "",
    "Hi,",
    "",
    "Thank you for sharing the project details! To make sure we scope everything accurately before starting work, could you please clarify the following points?",
    "",
    ...sorted.map((q, idx) => `${idx + 1}. [${q.priority}] ${q.question}`),
    "",
    "Once we confirm these details, we can finalize the project brief and timeline.",
    "",
    "Best regards,",
  ];
  return lines.join("\n");
}
