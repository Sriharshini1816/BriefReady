"use client";

import { useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, ShieldCheck } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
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
  REQUIREMENT_CATEGORIES,
  REQUIREMENT_STATUSES,
  type ClientMessage,
  type RequirementCategory,
  type RequirementItem,
  type RequirementStatus,
} from "@/types/brief";
import {
  cleanCandidateQuote,
  verifyRequirementStatus,
} from "@/lib/verification/quote-verifier";
import { createId } from "@/lib/utils";

interface RequirementEditorDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  editingItem: RequirementItem | null;
  messages: ClientMessage[];
  onSave: (item: RequirementItem, isNew: boolean) => void;
}

export function RequirementEditorDialog({
  open,
  onOpenChange,
  editingItem,
  messages,
  onSave,
}: RequirementEditorDialogProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState<RequirementCategory>("Features");
  const [status, setStatus] = useState<RequirementStatus>("ASSUMED");
  const [sourceQuote, setSourceQuote] = useState("");
  const [conflictingQuote, setConflictingQuote] = useState("");
  const [explanation, setExplanation] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (editingItem) {
      setTitle(editingItem.title);
      setDescription(editingItem.description);
      setCategory(editingItem.category);
      setStatus(editingItem.status);
      setSourceQuote(editingItem.sourceQuote);
      setConflictingQuote(editingItem.conflictingQuote ?? "");
      setExplanation(editingItem.explanation);
    } else {
      setTitle("");
      setDescription("");
      setCategory("Features");
      // Default manually added requirements to ASSUMED — NEVER auto-confirmed!
      setStatus("ASSUMED");
      setSourceQuote("");
      setConflictingQuote("");
      setExplanation("Added manually during brief review.");
    }
  }, [open, editingItem]);

  const liveQuoteCheck =
    status === "CONFIRMED" && sourceQuote.trim().length >= 3
      ? verifyRequirementStatus({
          proposedStatus: "CONFIRMED",
          sourceQuote,
          allowedMessages: messages,
          manuallyVerified: true,
        })
      : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (title.trim().length < 2) {
      setError("Title must be at least 2 characters.");
      return;
    }
    if (description.trim().length < 2) {
      setError("Please provide a short description.");
      return;
    }

    // Strict programmatic enforcement of NO QUOTE, NO CONFIRMATION for manual edits too!
    const verification = verifyRequirementStatus({
      proposedStatus: status,
      sourceQuote,
      allowedMessages: messages,
      preferredMessageId: editingItem?.sourceMessageId ?? "original",
      manuallyVerified: true,
    });

    if (status === "CONFIRMED" && !verification.passed) {
      setError(
        "No Quote, No Confirmation: To mark this requirement as Confirmed, paste an exact verbatim quotation that exists inside the original client message or a saved client reply."
      );
      return;
    }

    const now = new Date().toISOString();
    const cleaned = cleanCandidateQuote(sourceQuote);

    const saved: RequirementItem = {
      id: editingItem?.id ?? createId("req"),
      title: title.trim(),
      description: description.trim(),
      category,
      status: verification.finalStatus,
      sourceQuote:
        verification.passed && verification.matchedText
          ? verification.matchedText
          : cleaned,
      sourceMessageId:
        verification.matchedMessageId ?? editingItem?.sourceMessageId ?? "original",
      conflictingQuote:
        status === "CONFLICTING" && conflictingQuote.trim()
          ? cleanCandidateQuote(conflictingQuote)
          : undefined,
      conflictingMessageId:
        status === "CONFLICTING" && conflictingQuote.trim()
          ? editingItem?.conflictingMessageId ?? "original"
          : undefined,
      explanation:
        explanation.trim() ||
        (editingItem ? "Updated manually." : "Added manually."),
      verification,
      manuallyAdded: editingItem ? editingItem.manuallyAdded : true,
      manuallyEdited: true,
      updatedAt: now,
    };

    onSave(saved, !editingItem);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle>
            {editingItem ? "Edit Requirement" : "Add Requirement"}
          </DialogTitle>
          <DialogDescription>
            Manually added items default to <strong>Assumed</strong>. Marking
            any item <strong>Confirmed</strong> requires a verbatim quotation
            verified against the client messages.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="req-title">Title</Label>
            <Input
              id="req-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., UPI online payment checkout"
              required
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="req-desc">Description</Label>
            <Textarea
              id="req-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe what needs to be built or clarified..."
              rows={3}
              required
            />
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="req-cat">Category</Label>
              <Select
                value={category}
                onValueChange={(v) => setCategory(v as RequirementCategory)}
              >
                <SelectTrigger id="req-cat">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REQUIREMENT_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="req-status">Status</Label>
              <Select
                value={status}
                onValueChange={(v) => {
                  setStatus(v as RequirementStatus);
                  setError(null);
                }}
              >
                <SelectTrigger id="req-status">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {REQUIREMENT_STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {s}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="req-quote" className="flex items-center gap-1.5">
              Source Quotation
              {status === "CONFIRMED" ? (
                <span className="text-xs font-semibold text-rose-600">
                  (required &amp; verified)
                </span>
              ) : (
                <span className="text-xs font-normal text-[#64748b]">
                  (optional)
                </span>
              )}
            </Label>
            <Textarea
              id="req-quote"
              value={sourceQuote}
              onChange={(e) => {
                setSourceQuote(e.target.value);
                setError(null);
              }}
              placeholder="Paste exact wording copied from the client's message..."
              rows={2}
            />

            {status === "CONFIRMED" && liveQuoteCheck && (
              <div
                className={`flex items-start gap-1.5 rounded-lg px-2.5 py-2 text-xs ${
                  liveQuoteCheck.passed
                    ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
                    : "bg-rose-50 text-rose-800 border border-rose-200"
                }`}
              >
                {liveQuoteCheck.passed ? (
                  <CheckCircle2 className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                ) : (
                  <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                )}
                <span>{liveQuoteCheck.reason}</span>
              </div>
            )}
          </div>

          {status === "CONFLICTING" && (
            <div className="space-y-1.5">
              <Label htmlFor="req-conflict-quote">
                Conflicting Quotation{" "}
                <span className="text-xs font-normal text-[#64748b]">
                  (optional)
                </span>
              </Label>
              <Textarea
                id="req-conflict-quote"
                value={conflictingQuote}
                onChange={(e) => setConflictingQuote(e.target.value)}
                placeholder="Paste the second statement that contradicts the first..."
                rows={2}
              />
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="req-expl">Explanation / Rationale</Label>
            <Input
              id="req-expl"
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="Why does this item have this status?"
            />
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-medium text-rose-800"
            >
              <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancel
            </Button>
            <Button type="submit">
              {editingItem ? "Save Changes" : "Add Requirement"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
