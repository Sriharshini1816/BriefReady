"use client";

import { ClipboardCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ChecklistStatusBadge } from "@/components/shared/status-badge";
import type { ChecklistItem, ChecklistKey, ChecklistStatus } from "@/types/brief";

interface MissingChecklistPanelProps {
  items: ChecklistItem[];
  onUpdateItem: (key: ChecklistKey, updates: Partial<ChecklistItem>) => void;
}

export function MissingChecklistPanel({
  items,
  onUpdateItem,
}: MissingChecklistPanelProps) {
  const specified = items.filter((i) => i.status === "specified").length;
  const clarify = items.filter((i) => i.status === "needs_clarification").length;
  const missing = items.filter((i) => i.status === "not_specified").length;

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2">
              <ClipboardCheck className="h-5 w-5 text-[#4f46e5]" />
              Missing Information Checklist
            </CardTitle>
            <CardDescription className="mt-1">
              Track completeness across all 9 essential web-project scoping
              areas. Changes immediately recalculate project readiness.
            </CardDescription>
          </div>
          <div className="flex flex-wrap gap-2 text-xs font-semibold">
            <span className="rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-800">
              {specified} Specified
            </span>
            <span className="rounded-full bg-amber-50 border border-amber-200 px-2.5 py-1 text-amber-800">
              {clarify} Clarify
            </span>
            <span className="rounded-full bg-rose-50 border border-rose-200 px-2.5 py-1 text-rose-800">
              {missing} Not specified
            </span>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-3">
        {items.map((item) => (
          <div
            key={item.key}
            className="rounded-xl border border-[#e4e2f0] bg-[#faf9fd] p-4 space-y-3"
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-0.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-sm font-bold text-[#0f172a]">
                    {item.label}
                  </span>
                  <ChecklistStatusBadge status={item.status} />
                </div>
                <p className="text-xs text-[#52607a]">{item.description}</p>
              </div>

              <div className="w-full sm:w-48 shrink-0">
                <Select
                  value={item.status}
                  onValueChange={(value) =>
                    onUpdateItem(item.key, {
                      status: value as ChecklistStatus,
                      manuallyEdited: true,
                    })
                  }
                >
                  <SelectTrigger aria-label={`Status for ${item.label}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="specified">Specified</SelectItem>
                    <SelectItem value="needs_clarification">
                      Needs clarification
                    </SelectItem>
                    <SelectItem value="not_specified">Not specified</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <Input
              value={item.notes}
              onChange={(e) =>
                onUpdateItem(item.key, {
                  notes: e.target.value,
                  manuallyEdited: true,
                })
              }
              placeholder={`Add notes for ${item.label.toLowerCase()}...`}
              aria-label={`Notes for ${item.label}`}
              className="bg-white text-xs h-9"
            />
          </div>
        ))}
      </CardContent>
    </Card>
  );
}
