"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Download,
  FlaskConical,
  History,
  Pencil,
  Plus,
  ShieldAlert,
  ShieldCheck,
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
import { Input } from "@/components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import {
  DataSourceBadge,
  ReadinessBadge,
} from "@/components/shared/status-badge";
import { SourceMessageViewer } from "@/components/shared/source-message-viewer";
import { RequirementCard } from "@/components/requirements/requirement-card";
import { RequirementEditorDialog } from "@/components/requirements/requirement-editor-dialog";
import { MissingChecklistPanel } from "@/components/brief/missing-checklist-panel";
import { VagueConflictsPanel } from "@/components/brief/vague-conflicts-panel";
import { QuestionsPanel } from "@/components/questions/questions-panel";
import { ReplyUpdatePanel } from "@/components/brief/reply-update-panel";
import {
  deleteProjectById,
  getProjectById,
  recalculateProjectState,
  upsertProject,
} from "@/lib/storage/projects";
import { createBakeryDemoProject } from "@/lib/ai/demo-data";
import { downloadBriefPdf } from "@/lib/pdf/export-pdf";
import { createId, formatDateTime } from "@/lib/utils";
import type {
  BriefProject,
  ChecklistItem,
  ChecklistKey,
  ClientQuestion,
  RequirementItem,
  RequirementStatus,
} from "@/types/brief";

interface BriefWorkspaceClientProps {
  projectId: string;
}

type RequirementFilter = "ALL" | RequirementStatus;

export function BriefWorkspaceClient({ projectId }: BriefWorkspaceClientProps) {
  const router = useRouter();
  const [project, setProject] = useState<BriefProject | null>(null);
  const [hydrated, setHydrated] = useState(false);

  // Title inline editing
  const [editingTitle, setEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState("");

  // Active tab + requirements filter
  const [activeTab, setActiveTab] = useState("requirements");
  const [reqFilter, setReqFilter] = useState<RequirementFilter>("ALL");

  // Source quote highlighting state
  const [highlightedReqId, setHighlightedReqId] = useState<string | null>(null);
  const [activeQuote, setActiveQuote] = useState<string | null>(null);
  const [activeMessageId, setActiveMessageId] = useState<string | null>(null);
  const [activeQuoteTitle, setActiveQuoteTitle] = useState<string | null>(null);

  // Requirement add/edit dialog state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingRequirement, setEditingRequirement] =
    useState<RequirementItem | null>(null);

  // Delete requirement confirmation
  const [reqToDelete, setReqToDelete] = useState<RequirementItem | null>(null);

  // Toast feedback
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const found = getProjectById(projectId);
    setProject(found);
    setDraftTitle(found?.name ?? "");
    setHydrated(true);
  }, [projectId]);

  const showNotice = (msg: string) => {
    setNotice(msg);
    setTimeout(() => setNotice((prev) => (prev === msg ? null : prev)), 3000);
  };

  const commitProject = (updated: BriefProject, logSummary?: string) => {
    const withLog: BriefProject = logSummary
      ? {
          ...updated,
          changeHistory: [
            {
              id: createId("chg"),
              timestamp: new Date().toISOString(),
              type: "manual_edit",
              dataSource: "manual",
              summary: logSummary,
            },
            ...updated.changeHistory,
          ],
        }
      : updated;

    const recalculated = recalculateProjectState(withLog);
    setProject(recalculated);
    upsertProject(recalculated);
  };

  const handleSaveTitle = () => {
    if (!project) return;
    const trimmed = draftTitle.trim();
    if (trimmed.length < 2) {
      setDraftTitle(project.name);
      setEditingTitle(false);
      return;
    }
    if (trimmed !== project.name) {
      commitProject(
        { ...project, name: trimmed },
        `Renamed project to "${trimmed}".`
      );
      showNotice("Project title updated.");
    }
    setEditingTitle(false);
  };

  const handleHighlightQuote = (req: RequirementItem) => {
    setHighlightedReqId(req.id);
    setActiveQuote(req.sourceQuote);
    setActiveMessageId(req.sourceMessageId || "original");
    setActiveQuoteTitle(req.title);
  };

  const handleClearHighlight = () => {
    setHighlightedReqId(null);
    setActiveQuote(null);
    setActiveMessageId(null);
    setActiveQuoteTitle(null);
  };

  const handleSaveRequirement = (item: RequirementItem, isNew: boolean) => {
    if (!project) return;
    const nextReqs = isNew
      ? [item, ...project.requirements]
      : project.requirements.map((r) => (r.id === item.id ? item : r));
    commitProject(
      { ...project, requirements: nextReqs },
      isNew
        ? `Added requirement "${item.title}" (${item.status}).`
        : `Edited requirement "${item.title}" (${item.status}).`
    );
    showNotice(isNew ? "Requirement added." : "Requirement saved.");
  };

  const handleConfirmDeleteRequirement = () => {
    if (!project || !reqToDelete) return;
    const nextReqs = project.requirements.filter(
      (r) => r.id !== reqToDelete.id
    );
    commitProject(
      { ...project, requirements: nextReqs },
      `Deleted requirement "${reqToDelete.title}".`
    );
    if (highlightedReqId === reqToDelete.id) {
      handleClearHighlight();
    }
    setReqToDelete(null);
    showNotice("Requirement removed.");
  };

  const handleUpdateChecklistItem = (
    key: ChecklistKey,
    updates: Partial<ChecklistItem>
  ) => {
    if (!project) return;
    const nextList = project.missingChecklist.map((item) =>
      item.key === key ? { ...item, ...updates } : item
    );
    commitProject({ ...project, missingChecklist: nextList });
  };

  const handleToggleContradictionResolved = (id: string) => {
    if (!project) return;
    const target = project.contradictions.find((c) => c.id === id);
    const nextContras = project.contradictions.map((c) =>
      c.id === id
        ? {
            ...c,
            resolutionStatus:
              c.resolutionStatus === "resolved"
                ? ("open" as const)
                : ("resolved" as const),
          }
        : c
    );
    commitProject(
      { ...project, contradictions: nextContras },
      `Marked contradiction "${target?.title ?? id}" as ${
        target?.resolutionStatus === "resolved" ? "open" : "resolved"
      }.`
    );
  };

  const handleChangeQuestions = (next: ClientQuestion[], logMsg: string) => {
    if (!project) return;
    commitProject({ ...project, questions: next }, logMsg);
  };

  const handleExportPdf = () => {
    if (!project) return;
    downloadBriefPdf(project);
    showNotice("PDF downloaded.");
  };

  const handleDeleteProject = () => {
    if (!project) return;
    deleteProjectById(project.id);
    router.push("/dashboard");
  };

  if (!hydrated) {
    return (
      <main className="mx-auto max-w-7xl px-4 py-16 text-center text-sm text-[#64748b]">
        Loading project brief...
      </main>
    );
  }

  if (!project) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <Card>
          <CardHeader className="text-center">
            <CardTitle className="text-2xl">Brief not found</CardTitle>
            <CardDescription>
              This brief may have been deleted from browser localStorage or
              opened in a different browser.
            </CardDescription>
          </CardHeader>
          <CardContent className="flex flex-wrap justify-center gap-3">
            <Button asChild>
              <Link href="/dashboard">Go to Dashboard</Link>
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                const demo = createBakeryDemoProject();
                upsertProject(demo);
                router.push(`/brief/${demo.id}`);
              }}
            >
              <FlaskConical className="h-4 w-4 text-[#4f46e5]" />
              Load Bakery Demo
            </Button>
          </CardContent>
        </Card>
      </main>
    );
  }

  const counts = project.readiness.counts;
  const filteredRequirements =
    reqFilter === "ALL"
      ? project.requirements
      : project.requirements.filter((r) => r.status === reqFilter);

  return (
    <main className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8 space-y-6">
      {/* Subtle Save Notice */}
      {notice && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-xl bg-[#0f172a] px-4 py-2.5 text-xs font-semibold text-white shadow-lg flex items-center gap-2"
        >
          <Check className="h-3.5 w-3.5 text-emerald-400" />
          {notice}
        </div>
      )}

      {/* Top Navigation & Title Header */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#52607a] hover:text-[#4f46e5] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            All Briefs
          </Link>

          <div className="flex flex-wrap items-center gap-2">
            <Button variant="outline" size="sm" onClick={handleExportPdf}>
              <Download className="h-4 w-4 text-[#4f46e5]" />
              Download PDF
            </Button>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-[#64748b] hover:text-rose-700 hover:bg-rose-50"
                >
                  <Trash2 className="h-4 w-4" />
                  Delete
                </Button>
              </AlertDialogTrigger>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Delete “{project.name}”?</AlertDialogTitle>
                  <AlertDialogDescription>
                    This removes the brief, requirements, and reply history from
                    browser localStorage permanently.
                  </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction onClick={handleDeleteProject}>
                    Delete Brief
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <DataSourceBadge source={project.dataSource} />
              <Badge variant="outline">{project.category}</Badge>
              {project.clientName && (
                <Badge variant="secondary">Client: {project.clientName}</Badge>
              )}
              <span className="text-xs text-[#64748b]">
                Updated {formatDateTime(project.updatedAt)}
              </span>
            </div>

            {editingTitle ? (
              <div className="flex flex-wrap items-center gap-2">
                <Input
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleSaveTitle();
                    if (e.key === "Escape") {
                      setDraftTitle(project.name);
                      setEditingTitle(false);
                    }
                  }}
                  autoFocus
                  className="text-xl font-bold max-w-md"
                />
                <Button size="sm" onClick={handleSaveTitle}>
                  Save
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setDraftTitle(project.name);
                    setEditingTitle(false);
                  }}
                >
                  Cancel
                </Button>
              </div>
            ) : (
              <div className="flex items-center gap-2 group">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a]">
                  {project.name}
                </h1>
                <button
                  type="button"
                  onClick={() => setEditingTitle(true)}
                  className="rounded-md p-1.5 text-[#64748b] hover:bg-[#ede9fe] hover:text-[#3730a3] transition-colors cursor-pointer"
                  aria-label="Edit project title"
                  title="Edit project title"
                >
                  <Pencil className="h-4 w-4" />
                </button>
              </div>
            )}

            <p className="text-sm leading-relaxed text-[#475569]">
              {project.summary}
            </p>
          </div>
        </div>
      </div>

      {/* Honest Demo Notice Banner */}
      {project.dataSource === "demo" && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/80 px-4 py-3 text-xs text-indigo-950 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 text-[#4f46e5] shrink-0" />
            <span>
              <strong>Sample Demo Brief:</strong> These pre-prepared results
              illustrate the Bakery workflow without requiring a Gemini API key.
              Every Confirmed quote still passed live deterministic verification.
            </span>
          </div>
          <Link
            href="/brief/new"
            className="font-bold text-[#4f46e5] hover:underline"
          >
            Analyze your own message →
          </Link>
        </div>
      )}

      {/* Readiness Banner & KPI Cards */}
      <Card
        className={
          project.readiness.level === "READY_TO_START"
            ? "border-emerald-200 bg-emerald-50/50"
            : project.readiness.level === "NEEDS_CLARIFICATION"
            ? "border-amber-200 bg-amber-50/40"
            : "border-rose-200 bg-rose-50/40"
        }
      >
        <CardContent className="p-5 space-y-4">
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-1.5 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2.5">
                <ReadinessBadge
                  level={project.readiness.level}
                  label={project.readiness.label}
                />
                <span className="text-xs font-bold text-[#334155]">
                  Clarity score: {project.readiness.score}/100
                </span>
              </div>
              <p className="text-sm font-medium text-[#1e293b]">
                {project.readiness.summary}
              </p>
            </div>

            <div className="grid grid-cols-5 gap-2 shrink-0">
              {[
                { label: "Total", value: counts.total, cls: "text-[#0f172a]" },
                {
                  label: "Confirmed",
                  value: counts.confirmed,
                  cls: "text-emerald-700",
                },
                {
                  label: "Assumed",
                  value: counts.assumed,
                  cls: "text-amber-700",
                },
                {
                  label: "Missing",
                  value: counts.missing,
                  cls: "text-rose-700",
                },
                {
                  label: "Conflicts",
                  value: counts.conflicting,
                  cls: "text-violet-800",
                },
              ].map((kpi) => (
                <div
                  key={kpi.label}
                  className="rounded-xl border border-[#e4e2f0] bg-white px-3 py-2 text-center min-w-[66px]"
                >
                  <div className={`text-xl font-extrabold ${kpi.cls}`}>
                    {kpi.value}
                  </div>
                  <div className="text-[10px] font-semibold text-[#52607a]">
                    {kpi.label}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {(project.readiness.blockers.length > 0 ||
            project.readiness.warnings.length > 0) && (
            <div className="grid gap-3 md:grid-cols-2 border-t border-black/5 pt-3 text-xs">
              {project.readiness.blockers.length > 0 && (
                <div className="space-y-1">
                  <div className="font-bold text-rose-800 flex items-center gap-1">
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Blocking gaps before starting work
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-rose-900/90">
                    {project.readiness.blockers.map((b, i) => (
                      <li key={i}>{b}</li>
                    ))}
                  </ul>
                </div>
              )}
              {project.readiness.warnings.length > 0 && (
                <div className="space-y-1">
                  <div className="font-bold text-amber-800 flex items-center gap-1">
                    <AlertTriangle className="h-3.5 w-3.5" />
                    Items to clarify
                  </div>
                  <ul className="list-disc pl-4 space-y-0.5 text-amber-900/90">
                    {project.readiness.warnings.map((w, i) => (
                      <li key={i}>{w}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}

          {/* Verification Audit Strip */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-medium text-[#52607a] border-t border-black/5 pt-2.5">
            <span className="inline-flex items-center gap-1 text-[#3730a3] font-semibold">
              <ShieldCheck className="h-3.5 w-3.5" />
              No Quote, No Confirmation
            </span>
            <span>
              {project.verificationSummary.verifiedConfirmed} verified confirmed
            </span>
            <span>
              {project.verificationSummary.downgradedToAssumed} downgraded from
              unverified AI quote
            </span>
            <span>{project.messages.length} saved message(s)</span>
          </div>
        </CardContent>
      </Card>

      {/* Main Workspace Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
        <TabsList className="w-full justify-start overflow-x-auto">
          <TabsTrigger value="requirements">
            Requirements ({counts.total})
          </TabsTrigger>
          <TabsTrigger value="checklist">
            Checklist ({counts.checklistSpecified}/9)
          </TabsTrigger>
          <TabsTrigger value="risks">
            Vague &amp; Conflicts (
            {project.vagueStatements.length + project.contradictions.length})
          </TabsTrigger>
          <TabsTrigger value="questions">
            Questions ({project.questions.length})
          </TabsTrigger>
          <TabsTrigger value="reply">Client Reply Update</TabsTrigger>
          <TabsTrigger value="history">
            History ({project.changeHistory.length})
          </TabsTrigger>
        </TabsList>

        {/* TAB 1: REQUIREMENTS + STICKY SOURCE QUOTE HIGHLIGHTER */}
        <TabsContent value="requirements">
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1.45fr)_minmax(320px,1fr)] items-start">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap gap-1.5" role="group" aria-label="Filter requirements by status">
                  {(
                    [
                      { key: "ALL", label: `All (${counts.total})` },
                      {
                        key: "CONFIRMED",
                        label: `Confirmed (${counts.confirmed})`,
                      },
                      { key: "ASSUMED", label: `Assumed (${counts.assumed})` },
                      { key: "MISSING", label: `Missing (${counts.missing})` },
                      {
                        key: "CONFLICTING",
                        label: `Conflicting (${counts.conflicting})`,
                      },
                    ] as Array<{ key: RequirementFilter; label: string }>
                  ).map((chip) => (
                    <button
                      key={chip.key}
                      type="button"
                      onClick={() => setReqFilter(chip.key)}
                      className={`rounded-full px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer border ${
                        reqFilter === chip.key
                          ? "border-[#4f46e5] bg-[#4f46e5] text-white"
                          : "border-[#d9d6ea] bg-white text-[#475569] hover:bg-[#f3f1fb]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    setEditingRequirement(null);
                    setEditorOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Requirement
                </Button>
              </div>

              {filteredRequirements.length === 0 ? (
                <Card>
                  <CardContent className="py-12 text-center text-sm text-[#64748b]">
                    No requirements in this status bucket.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-3">
                  {filteredRequirements.map((req) => (
                    <RequirementCard
                      key={req.id}
                      requirement={req}
                      isHighlighted={highlightedReqId === req.id}
                      onHighlightQuote={handleHighlightQuote}
                      onEdit={(r) => {
                        setEditingRequirement(r);
                        setEditorOpen(true);
                      }}
                      onDelete={(r) => setReqToDelete(r)}
                    />
                  ))}
                </div>
              )}
            </div>

            <SourceMessageViewer
              messages={project.messages}
              activeQuote={activeQuote}
              activeMessageId={activeMessageId}
              activeTitle={activeQuoteTitle}
              vagueStatements={project.vagueStatements}
              onClearHighlight={handleClearHighlight}
            />
          </div>
        </TabsContent>

        {/* TAB 2: MISSING CHECKLIST */}
        <TabsContent value="checklist">
          <MissingChecklistPanel
            items={project.missingChecklist}
            onUpdateItem={handleUpdateChecklistItem}
          />
        </TabsContent>

        {/* TAB 3: VAGUE & CONFLICTS */}
        <TabsContent value="risks">
          <VagueConflictsPanel
            vagueStatements={project.vagueStatements}
            contradictions={project.contradictions}
            onToggleContradictionResolved={handleToggleContradictionResolved}
          />
        </TabsContent>

        {/* TAB 4: QUESTIONS */}
        <TabsContent value="questions">
          <QuestionsPanel
            projectName={project.name}
            questions={project.questions}
            requirements={project.requirements}
            onChangeQuestions={handleChangeQuestions}
          />
        </TabsContent>

        {/* TAB 5: CLIENT REPLY UPDATE */}
        <TabsContent value="reply">
          <ReplyUpdatePanel
            project={project}
            onProjectUpdated={(updated, summary) => {
              const recalculated = recalculateProjectState(updated);
              setProject(recalculated);
              upsertProject(recalculated);
              showNotice(
                `Brief updated (+${summary.newlyConfirmed.length} confirmed, +${summary.newlyAdded.length} added).`
              );
            }}
          />
        </TabsContent>

        {/* TAB 6: CHANGE HISTORY */}
        <TabsContent value="history">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <History className="h-5 w-5 text-[#4f46e5]" />
                Brief Audit &amp; Change History
              </CardTitle>
              <CardDescription>
                Every analysis run, sample load, manual edit, and client reply
                reconciliation is logged chronologically.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {project.changeHistory.map((entry) => (
                <div
                  key={entry.id}
                  className="rounded-xl border border-[#e4e2f0] bg-[#faf9fd] p-4 space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          entry.dataSource === "demo"
                            ? "demo"
                            : entry.type === "client_reply_update"
                            ? "confirmed"
                            : "secondary"
                        }
                      >
                        {entry.type.replaceAll("_", " ")}
                      </Badge>
                      <span className="text-[11px] font-medium uppercase tracking-wide text-[#64748b]">
                        {entry.dataSource}
                      </span>
                    </div>
                    <span className="text-xs text-[#64748b]">
                      {formatDateTime(entry.timestamp)}
                    </span>
                  </div>
                  <p className="text-sm text-[#1e293b]">{entry.summary}</p>
                  {entry.diff && (
                    <p className="text-xs text-[#52607a]">
                      +{entry.diff.newlyConfirmed.length} newly confirmed · +
                      {entry.diff.newlyAdded.length} added · +
                      {entry.diff.newlyMissing.length} newly missing · +
                      {entry.diff.newlyConflicting.length} conflicting ·{" "}
                      {entry.diff.unchangedCount} unchanged
                    </p>
                  )}
                </div>
              ))}
            </CardContent>
          </Card>
        </TabsContent>
      </Tabs>

      {/* Add / Edit Requirement Modal */}
      <RequirementEditorDialog
        open={editorOpen}
        onOpenChange={setEditorOpen}
        editingItem={editingRequirement}
        messages={project.messages}
        onSave={handleSaveRequirement}
      />

      {/* Delete Requirement Confirm Modal */}
      <AlertDialog
        open={Boolean(reqToDelete)}
        onOpenChange={(open) => {
          if (!open) setReqToDelete(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remove requirement?</AlertDialogTitle>
            <AlertDialogDescription>
              “{reqToDelete?.title}” will be removed from this brief and
              readiness will be recalculated immediately.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmDeleteRequirement}>
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
