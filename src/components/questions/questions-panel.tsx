"use client";

import { useState } from "react";
import {
  Check,
  Copy,
  MessageCircleQuestion,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PriorityBadge } from "@/components/shared/status-badge";
import {
  createId,
  formatQuestionsForClipboard,
  sortQuestionsByPriority,
} from "@/lib/utils";
import {
  QUESTION_PRIORITIES,
  type ClientQuestion,
  type QuestionPriority,
  type RequirementItem,
} from "@/types/brief";

interface QuestionsPanelProps {
  projectName: string;
  questions: ClientQuestion[];
  requirements: RequirementItem[];
  onChangeQuestions: (next: ClientQuestion[], logMessage: string) => void;
}

export function QuestionsPanel({
  projectName,
  questions,
  requirements,
  onChangeQuestions,
}: QuestionsPanelProps) {
  const sorted = sortQuestionsByPriority(questions);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [copiedAll, setCopiedAll] = useState(false);

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<ClientQuestion | null>(null);
  const [questionText, setQuestionText] = useState("");
  const [priority, setPriority] = useState<QuestionPriority>("High");
  const [reason, setReason] = useState("");
  const [relatedReqId, setRelatedReqId] = useState<string>("none");

  const openAdd = () => {
    setEditing(null);
    setQuestionText("");
    setPriority("High");
    setReason("");
    setRelatedReqId("none");
    setDialogOpen(true);
  };

  const openEdit = (q: ClientQuestion) => {
    setEditing(q);
    setQuestionText(q.question);
    setPriority(q.priority);
    setReason(q.reason);
    setRelatedReqId(q.relatedRequirementId ?? "none");
    setDialogOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (questionText.trim().length < 5) return;

    const relReq =
      relatedReqId !== "none"
        ? requirements.find((r) => r.id === relatedReqId)
        : undefined;

    if (editing) {
      const next = questions.map((q) =>
        q.id === editing.id
          ? {
              ...q,
              question: questionText.trim(),
              priority,
              reason: reason.trim() || "Clarifies project scope.",
              relatedRequirementId: relReq?.id ?? null,
              relatedRequirementTitle: relReq?.title ?? null,
              manuallyEdited: true,
            }
          : q
      );
      onChangeQuestions(
        sortQuestionsByPriority(next),
        `Edited client question: "${questionText.trim().slice(0, 60)}"`
      );
    } else {
      const added: ClientQuestion = {
        id: createId("q"),
        question: questionText.trim(),
        priority,
        reason: reason.trim() || "Custom clarification question.",
        relatedRequirementId: relReq?.id ?? null,
        relatedRequirementTitle: relReq?.title ?? null,
        answered: false,
        manuallyEdited: true,
        createdAt: new Date().toISOString(),
      };
      onChangeQuestions(
        sortQuestionsByPriority([added, ...questions]),
        `Added custom ${priority}-priority question.`
      );
    }
    setDialogOpen(false);
  };

  const handleDelete = (q: ClientQuestion) => {
    onChangeQuestions(
      questions.filter((item) => item.id !== q.id),
      `Deleted client question: "${q.question.slice(0, 50)}"`
    );
  };

  const handleToggleAnswered = (q: ClientQuestion) => {
    const next = questions.map((item) =>
      item.id === q.id ? { ...item, answered: !item.answered } : item
    );
    onChangeQuestions(
      sortQuestionsByPriority(next),
      `Marked question as ${q.answered ? "open" : "answered"}.`
    );
  };

  const handleCopyOne = async (q: ClientQuestion) => {
    try {
      await navigator.clipboard.writeText(q.question);
      setCopiedId(q.id);
      setTimeout(() => setCopiedId((prev) => (prev === q.id ? null : prev)), 1800);
    } catch {
      // Fallback for restricted clipboard environments
    }
  };

  const handleCopyAll = async () => {
    try {
      await navigator.clipboard.writeText(
        formatQuestionsForClipboard(projectName, sorted)
      );
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {
      // Ignore if clipboard API blocked
    }
  };

  return (
    <>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <MessageCircleQuestion className="h-5 w-5 text-[#4f46e5]" />
                Prioritized Client Questions ({sorted.length})
              </CardTitle>
              <CardDescription className="mt-1">
                High-priority blockers always appear first, phrased in clear,
                client-friendly language.
              </CardDescription>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={handleCopyAll}
                disabled={sorted.length === 0}
              >
                {copiedAll ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-700" />
                    Copied All!
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    Copy All Questions
                  </>
                )}
              </Button>
              <Button type="button" size="sm" onClick={openAdd}>
                <Plus className="h-3.5 w-3.5" />
                Add Question
              </Button>
            </div>
          </div>
        </CardHeader>

        <CardContent className="space-y-3">
          {sorted.length === 0 ? (
            <div className="rounded-xl border border-dashed border-[#d9d6ea] py-10 text-center text-sm text-[#64748b]">
              No clarification questions yet. Add one manually to keep track of
              follow-ups with the client.
            </div>
          ) : (
            sorted.map((q) => (
              <div
                key={q.id}
                className={`rounded-xl border p-4 transition-colors ${
                  q.answered
                    ? "border-[#e4e2f0] bg-[#f8f7fc] opacity-75"
                    : q.priority === "High"
                    ? "border-rose-200 bg-rose-50/20"
                    : "border-[#e4e2f0] bg-white"
                }`}
              >
                <div className="flex items-start gap-3">
                  <Checkbox
                    checked={q.answered}
                    onCheckedChange={() => handleToggleAnswered(q)}
                    aria-label={`Mark "${q.question}" as answered`}
                    className="mt-1"
                  />

                  <div className="flex-1 min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <PriorityBadge priority={q.priority} />
                      {q.relatedRequirementTitle && (
                        <Badge variant="outline" className="text-[11px]">
                          Re: {q.relatedRequirementTitle}
                        </Badge>
                      )}
                      {q.answered && (
                        <Badge variant="confirmed" className="text-[11px]">
                          Answered
                        </Badge>
                      )}
                    </div>

                    <p
                      className={`text-sm font-semibold leading-relaxed text-[#0f172a] ${
                        q.answered ? "line-through text-[#64748b]" : ""
                      }`}
                    >
                      {q.question}
                    </p>
                    <p className="text-xs text-[#52607a]">
                      <span className="font-semibold">Why ask:</span> {q.reason}
                    </p>
                  </div>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[#64748b] hover:text-[#4f46e5]"
                      onClick={() => handleCopyOne(q)}
                      aria-label="Copy question"
                      title="Copy question"
                    >
                      {copiedId === q.id ? (
                        <Check className="h-3.5 w-3.5 text-emerald-700" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[#64748b] hover:text-[#0f172a]"
                      onClick={() => openEdit(q)}
                      aria-label="Edit question"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="h-8 w-8 text-[#64748b] hover:text-rose-700 hover:bg-rose-50"
                      onClick={() => handleDelete(q)}
                      aria-label="Delete question"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
              </div>
            ))
          )}
        </CardContent>
      </Card>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {editing ? "Edit Client Question" : "Add Custom Client Question"}
            </DialogTitle>
            <DialogDescription>
              Keep questions concise, specific, and friendly so the client can
              answer quickly.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="q-text">Question</Label>
              <Textarea
                id="q-text"
                value={questionText}
                onChange={(e) => setQuestionText(e.target.value)}
                rows={3}
                placeholder="e.g., Should customers receive SMS confirmation after placing an order?"
                required
              />
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="q-priority">Priority</Label>
                <Select
                  value={priority}
                  onValueChange={(v) => setPriority(v as QuestionPriority)}
                >
                  <SelectTrigger id="q-priority">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {QUESTION_PRIORITIES.map((p) => (
                      <SelectItem key={p} value={p}>
                        {p}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="q-related">Related Requirement</Label>
                <Select value={relatedReqId} onValueChange={setRelatedReqId}>
                  <SelectTrigger id="q-related">
                    <SelectValue placeholder="None" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">None</SelectItem>
                    {requirements.map((r) => (
                      <SelectItem key={r.id} value={r.id}>
                        {r.title}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="q-reason">Reason for Asking</Label>
              <Input
                id="q-reason"
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="How does this affect scope, timeline, or budget?"
              />
            </div>

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setDialogOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit">
                {editing ? "Save Question" : "Add Question"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
