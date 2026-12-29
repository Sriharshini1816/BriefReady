"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileText,
  FlaskConical,
  FolderOpen,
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
import {
  deleteProjectById,
  loadProjects,
  upsertProject,
} from "@/lib/storage/projects";
import { createBakeryDemoProject } from "@/lib/ai/demo-data";
import { formatDate } from "@/lib/utils";
import type { BriefProject } from "@/types/brief";

export function DashboardClient() {
  const router = useRouter();
  const [projects, setProjects] = useState<BriefProject[]>([]);
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    setProjects(loadProjects());
    setHydrated(true);
  }, []);

  const totalBriefs = projects.length;
  const readyCount = projects.filter(
    (p) => p.readiness.level === "READY_TO_START"
  ).length;
  const attentionCount = projects.filter(
    (p) => p.readiness.level !== "READY_TO_START"
  ).length;

  const handleLoadDemo = () => {
    const demo = createBakeryDemoProject();
    upsertProject(demo);
    setProjects(loadProjects());
    router.push(`/brief/${demo.id}`);
  };

  const handleDelete = (id: string) => {
    const next = deleteProjectById(id);
    setProjects(next);
  };

  return (
    <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
            BriefReady Workspace
          </p>
          <h1 className="mt-1 text-3xl font-extrabold tracking-tight text-[#0f172a]">
            Welcome back
          </h1>
          <p className="mt-1.5 text-sm text-[#52607a]">
            Every brief below is stored locally in your browser with full source
            quotes and revision history.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Button variant="outline" onClick={handleLoadDemo}>
            <FlaskConical className="h-4 w-4 text-[#4f46e5]" />
            Load Bakery Demo
          </Button>
          <Button asChild>
            <Link href="/brief/new">
              <Plus className="h-4 w-4" />
              Create New Brief
            </Link>
          </Button>
        </div>
      </div>

      {/* Live Metrics derived strictly from saved projects */}
      <div className="mt-8 grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-[#52607a]">
              Total Briefs
            </CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#ede9fe] text-[#4f46e5]">
              <FileText className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-[#0f172a]">
              {hydrated ? totalBriefs : "—"}
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Saved projects in localStorage
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-[#52607a]">
              Ready to Start
            </CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-emerald-700">
              {hydrated ? readyCount : "—"}
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Zero blockers, quotes verified
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between pb-2">
            <CardTitle className="text-sm font-semibold text-[#52607a]">
              Requiring Attention
            </CardTitle>
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-50 text-amber-700">
              <AlertTriangle className="h-4 w-4" />
            </span>
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-extrabold text-amber-700">
              {hydrated ? attentionCount : "—"}
            </div>
            <p className="mt-1 text-xs text-[#64748b]">
              Missing, assumed, or conflicting items
            </p>
          </CardContent>
        </Card>
      </div>

      {/* Recent Projects or Empty State */}
      <section className="mt-10" aria-labelledby="recent-projects-heading">
        <div className="mb-4 flex items-center justify-between">
          <h2
            id="recent-projects-heading"
            className="text-xl font-bold text-[#0f172a]"
          >
            Recent Projects
          </h2>
          {projects.length > 0 && (
            <span className="text-xs font-medium text-[#64748b]">
              Sorted by most recently updated
            </span>
          )}
        </div>

        {!hydrated ? (
          <Card>
            <CardContent className="py-12 text-center text-sm text-[#64748b]">
              Loading saved briefs...
            </CardContent>
          </Card>
        ) : projects.length === 0 ? (
          <Card className="border-dashed border-2 border-[#d9d6ea] bg-white/80">
            <CardContent className="flex flex-col items-center justify-center py-16 text-center px-6">
              <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-[#ede9fe] text-[#4f46e5]">
                <FolderOpen className="h-7 w-7" />
              </div>
              <h3 className="mt-5 text-xl font-bold text-[#0f172a]">
                No project briefs yet
              </h3>
              <p className="mt-2 max-w-md text-sm text-[#52607a]">
                Paste your first client email or chat message to extract
                quote-verified requirements, uncover missing details, and
                generate clear client questions.
              </p>
              <div className="mt-6 flex flex-wrap justify-center gap-3">
                <Button size="lg" asChild>
                  <Link href="/brief/new">
                    <Plus className="h-4 w-4" />
                    Create Your First Brief
                  </Link>
                </Button>
                <Button size="lg" variant="outline" onClick={handleLoadDemo}>
                  <FlaskConical className="h-4 w-4 text-[#4f46e5]" />
                  Explore Bakery Sample Brief
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {projects.map((project) => (
              <Card
                key={project.id}
                className="flex flex-col justify-between transition-all hover:border-[#c4bfe0] hover:shadow-[0_4px_20px_-8px_rgba(79,70,229,0.2)]"
              >
                <CardHeader className="pb-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                    <ReadinessBadge
                      level={project.readiness.level}
                      label={
                        project.readiness.level === "READY_TO_START"
                          ? "Ready to Start"
                          : project.readiness.level === "NEEDS_CLARIFICATION"
                          ? "Needs Clarification"
                          : "Not Ready"
                      }
                    />
                    <DataSourceBadge source={project.dataSource} />
                  </div>
                  <CardTitle className="line-clamp-2 text-lg">
                    <Link
                      href={`/brief/${project.id}`}
                      className="hover:text-[#4f46e5] transition-colors"
                    >
                      {project.name}
                    </Link>
                  </CardTitle>
                  <CardDescription className="text-xs">
                    {project.clientName ? `${project.clientName} · ` : ""}
                    {project.category} · Updated {formatDate(project.updatedAt)}
                  </CardDescription>
                </CardHeader>

                <CardContent className="space-y-4">
                  <p className="line-clamp-2 text-sm text-[#475569]">
                    {project.summary}
                  </p>

                  <div className="grid grid-cols-4 gap-1.5 text-center">
                    <div className="rounded-lg bg-emerald-50 px-1.5 py-2">
                      <div className="text-sm font-bold text-emerald-800">
                        {project.readiness.counts.confirmed}
                      </div>
                      <div className="text-[10px] font-medium text-emerald-700">
                        Confirmed
                      </div>
                    </div>
                    <div className="rounded-lg bg-amber-50 px-1.5 py-2">
                      <div className="text-sm font-bold text-amber-800">
                        {project.readiness.counts.assumed}
                      </div>
                      <div className="text-[10px] font-medium text-amber-700">
                        Assumed
                      </div>
                    </div>
                    <div className="rounded-lg bg-rose-50 px-1.5 py-2">
                      <div className="text-sm font-bold text-rose-800">
                        {project.readiness.counts.missing}
                      </div>
                      <div className="text-[10px] font-medium text-rose-700">
                        Missing
                      </div>
                    </div>
                    <div className="rounded-lg bg-violet-100 px-1.5 py-2">
                      <div className="text-sm font-bold text-violet-900">
                        {project.readiness.counts.conflicting}
                      </div>
                      <div className="text-[10px] font-medium text-violet-800">
                        Conflicts
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[#efedf7]">
                    <AlertDialog>
                      <AlertDialogTrigger asChild>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-xs text-[#64748b] hover:text-rose-700 hover:bg-rose-50 px-2"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </Button>
                      </AlertDialogTrigger>
                      <AlertDialogContent>
                        <AlertDialogHeader>
                          <AlertDialogTitle>Delete this brief?</AlertDialogTitle>
                          <AlertDialogDescription>
                            “{project.name}” and its full reply history will be
                            permanently removed from browser localStorage.
                          </AlertDialogDescription>
                        </AlertDialogHeader>
                        <AlertDialogFooter>
                          <AlertDialogCancel>Cancel</AlertDialogCancel>
                          <AlertDialogAction
                            onClick={() => handleDelete(project.id)}
                          >
                            Delete Brief
                          </AlertDialogAction>
                        </AlertDialogFooter>
                      </AlertDialogContent>
                    </AlertDialog>

                    <Button variant="secondary" size="sm" asChild>
                      <Link href={`/brief/${project.id}`}>
                        Open Brief
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}
