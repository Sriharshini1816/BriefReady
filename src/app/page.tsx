import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  CircleDashed,
  ClipboardCheck,
  FileDown,
  GitCompareArrows,
  HelpCircle,
  MessageCircleQuestion,
  ShieldCheck,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";

const FEATURES = [
  {
    icon: ShieldCheck,
    title: "Deterministic Quote Verification",
    description:
      "AI never decides what is confirmed on its own. Every candidate confirmation must match verbatim in the original message or it is automatically downgraded to Assumed.",
  },
  {
    icon: ClipboardCheck,
    title: "9-Point Completeness Checklist",
    description:
      "Automatically checks pages, features, content ownership, design, deadline, budget, integrations, deliverables, and definition of done.",
  },
  {
    icon: MessageCircleQuestion,
    title: "Prioritized Client Questions",
    description:
      "Converts missing details and contradictions into polite, ready-to-send questions sorted High to Low—with one-click copy for email or chat.",
  },
  {
    icon: Sparkles,
    title: "Vague Language Detection",
    description:
      "Flags subjective words like “premium”, “modern”, “fast”, or “user-friendly” and suggests concrete ways to turn them into measurable criteria.",
  },
  {
    icon: GitCompareArrows,
    title: "Client Reply Reconciliation",
    description:
      "Paste the client’s latest reply to see exactly what became newly confirmed, added, missing, or conflicting—while preserving the original message verbatim.",
  },
  {
    icon: FileDown,
    title: "Client-Ready PDF Export",
    description:
      "Generate a clean, structured, paginated PDF brief containing verified quotes, assumptions, gaps, questions, and full change history.",
  },
];

const STATUSES = [
  {
    name: "Confirmed",
    badgeClass: "confirmed" as const,
    border: "border-emerald-200 bg-emerald-50/40",
    icon: CheckCircle2,
    iconColor: "text-emerald-700",
    description:
      "The exact supporting quotation exists inside the client message and has passed programmatic substring verification.",
  },
  {
    name: "Assumed",
    badgeClass: "assumed" as const,
    border: "border-amber-200 bg-amber-50/40",
    icon: HelpCircle,
    iconColor: "text-amber-700",
    description:
      "A reasonable inference, vague phrasing, or AI claim downgraded because no verbatim quote backed it up.",
  },
  {
    name: "Missing",
    badgeClass: "missing" as const,
    border: "border-rose-200 bg-rose-50/40",
    icon: CircleDashed,
    iconColor: "text-rose-700",
    description:
      "An essential detail—such as pages, payment flow, content owner, budget, or definition of done—was not specified.",
  },
  {
    name: "Conflicting",
    badgeClass: "conflicting" as const,
    border: "border-violet-200 bg-violet-50/50",
    icon: AlertTriangle,
    iconColor: "text-violet-700",
    description:
      "Two or more client statements contradict each other and block starting work until resolved.",
  },
];

const WORKFLOW_STEPS = [
  {
    step: "01",
    title: "Paste the raw client message",
    description:
      "Drop in an unedited email, WhatsApp note, or chat request. BriefReady keeps the original text immutable as your source of truth.",
  },
  {
    step: "02",
    title: "Extract & verify every quote",
    description:
      "Gemini extracts structured requirements, gaps, vague words, and conflicts. Deterministic TypeScript code verifies every single quote before allowing Confirmed status.",
  },
  {
    step: "03",
    title: "Clarify, update & export PDF",
    description:
      "Copy prioritized questions to your client, paste their reply to reconcile changes, edit manually with verification enforced, and export a clean PDF brief.",
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8fc]">
      <SiteHeader variant="landing" />

      <main className="flex-1">
        {/* Hero */}
        <section className="relative overflow-hidden border-b border-[#e4e2f0] bg-white">
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top_right,rgba(79,70,229,0.08),transparent_55%),radial-gradient(ellipse_at_bottom_left,rgba(139,92,246,0.06),transparent_55%)] pointer-events-none" />
          <div className="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
            <div className="grid gap-12 lg:grid-cols-[1.08fr_0.92fr] lg:items-center">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#ddd6fe] bg-[#f5f3ff] px-3.5 py-1.5 text-xs font-bold text-[#4338ca]">
                  <ShieldCheck className="h-3.5 w-3.5" />
                  No Quote, No Confirmation — Built by TwinTech
                </div>

                <h1 className="text-4xl sm:text-5xl lg:text-[3.4rem] font-extrabold tracking-[-0.03em] leading-[1.1] text-[#0f172a]">
                  Stop guessing.{" "}
                  <span className="text-[#4f46e5]">
                    Start building with clarity.
                  </span>
                </h1>

                <p className="text-base sm:text-lg leading-relaxed text-[#475569] max-w-xl">
                  Freelancers and small dev teams lose weeks to vague client
                  emails, silent assumptions, and unpaid rework. BriefReady turns
                  any raw client message into a structured, quote-verified
                  project brief—before you write a single line of code.
                </p>

                <div className="flex flex-wrap gap-3 pt-2">
                  <Button size="lg" asChild>
                    <Link href="/brief/new">
                      Build Your First Brief
                      <ArrowRight className="h-4 w-4" />
                    </Link>
                  </Button>
                  <Button size="lg" variant="outline" asChild>
                    <a href="#how-it-works">See How It Works</a>
                  </Button>
                </div>

                <div className="flex flex-wrap items-center gap-x-6 gap-y-2 pt-3 text-xs font-semibold text-[#64748b]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Built-in Bakery Demo (No API key needed)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    Export real PDF briefs
                  </span>
                </div>
              </div>

              {/* Product Example Preview */}
              <Card className="border-[#ddd6fe] shadow-[0_20px_50px_-24px_rgba(79,70,229,0.28)] overflow-hidden">
                <div className="border-b border-[#efedf7] bg-[#faf9fd] px-5 py-3 flex items-center justify-between">
                  <span className="text-xs font-bold text-[#334155]">
                    Example Analysis — Bakery Request
                  </span>
                  <Badge variant="missing">Not Ready — Blocking Gaps</Badge>
                </div>
                <CardContent className="p-5 space-y-4">
                  <div className="rounded-xl border border-[#e4e2f0] bg-[#f8f7fc] p-3.5 text-sm leading-relaxed text-[#1e293b]">
                    <div className="mb-1 text-[11px] font-bold uppercase tracking-wider text-[#64748b]">
                      Original Client Message
                    </div>
                    “
                    <mark className="rounded bg-emerald-100 px-1 text-[#0f172a]">
                      Need a website for my bakery
                    </mark>{" "}
                    <mark className="rounded bg-amber-100 px-1 text-[#0f172a]">
                      before Diwali
                    </mark>
                    .{" "}
                    <mark className="rounded bg-emerald-100 px-1 text-[#0f172a]">
                      People should be able to order cakes.
                    </mark>{" "}
                    Make it look{" "}
                    <span className="quote-highlight-vague">premium</span>.”
                  </div>

                  <div className="space-y-2.5 text-xs">
                    <div className="flex items-start justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 p-3">
                      <div>
                        <span className="font-bold text-emerald-900 block">
                          Cake ordering capability
                        </span>
                        <span className="italic text-emerald-800">
                          Quote: “People should be able to order cakes.”
                        </span>
                      </div>
                      <Badge variant="confirmed" className="shrink-0">
                        Confirmed
                      </Badge>
                    </div>

                    <div className="flex items-start justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 p-3">
                      <div>
                        <span className="font-bold text-amber-900 block">
                          Vague word: “premium”
                        </span>
                        <span className="text-amber-800">
                          Needs reference sites or concrete style criteria.
                        </span>
                      </div>
                      <Badge variant="assumed" className="shrink-0">
                        Assumed
                      </Badge>
                    </div>

                    <div className="flex items-start justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50/70 p-3">
                      <div>
                        <span className="font-bold text-rose-900 block">
                          Online payment requirements
                        </span>
                        <span className="text-rose-800">
                          Ask: “Should customers pay online when ordering, or
                          pay at pickup or delivery?”
                        </span>
                      </div>
                      <Badge variant="missing" className="shrink-0">
                        Missing
                      </Badge>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </div>
          </div>
        </section>

        {/* Four Statuses */}
        <section
          id="statuses"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
              Honest Scoping Model
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0f172a]">
              Four statuses that prevent silent assumptions
            </h2>
            <p className="mt-2 text-base text-[#52607a]">
              Every extracted requirement is sorted deterministically so you
              always know what the client actually promised versus what still
              needs sign-off.
            </p>
          </div>

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {STATUSES.map((s) => {
              const Icon = s.icon;
              return (
                <Card key={s.name} className={`border ${s.border} shadow-xs`}>
                  <CardContent className="p-6 space-y-3">
                    <div className="flex items-center justify-between">
                      <Icon className={`h-6 w-6 ${s.iconColor}`} />
                      <Badge variant={s.badgeClass}>{s.name}</Badge>
                    </div>
                    <h3 className="text-lg font-bold text-[#0f172a]">
                      {s.name}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#475569]">
                      {s.description}
                    </p>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </section>

        {/* Features */}
        <section
          id="features"
          className="border-y border-[#e4e2f0] bg-white py-16 sm:py-20"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
                Built for Real Workflows
              </p>
              <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0f172a]">
                Everything you need between first message and kickoff
              </h2>
            </div>

            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((feat) => {
                const Icon = feat.icon;
                return (
                  <Card
                    key={feat.title}
                    className="border-[#e4e2f0] bg-[#fcfbfe] shadow-2xs"
                  >
                    <CardContent className="p-6 space-y-3">
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#ede9fe] text-[#4f46e5]">
                        <Icon className="h-5 w-5" />
                      </div>
                      <h3 className="text-base font-bold text-[#0f172a]">
                        {feat.title}
                      </h3>
                      <p className="text-sm leading-relaxed text-[#52607a]">
                        {feat.description}
                      </p>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          </div>
        </section>

        {/* 3-Step Workflow */}
        <section
          id="how-it-works"
          className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8"
        >
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-wider text-[#4f46e5]">
              How It Works
            </p>
            <h2 className="mt-2 text-3xl font-extrabold tracking-tight text-[#0f172a]">
              From messy chat thread to verified brief in three steps
            </h2>
          </div>

          <div className="mt-10 grid gap-6 md:grid-cols-3">
            {WORKFLOW_STEPS.map((item) => (
              <Card key={item.step} className="relative overflow-hidden">
                <CardContent className="p-6 space-y-3">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#4f46e5] text-sm font-extrabold text-white">
                    {item.step}
                  </span>
                  <h3 className="text-lg font-bold text-[#0f172a]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#52607a]">
                    {item.description}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>
        </section>

        {/* Benefits for Freelancers & Teams */}
        <section className="border-t border-[#e4e2f0] bg-white py-16 sm:py-20">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid gap-6 lg:grid-cols-2">
              <Card className="bg-[#f9f8fc]">
                <CardContent className="p-7 space-y-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#ede9fe] text-[#4f46e5]">
                    <Zap className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold text-[#0f172a]">
                    For Freelancers &amp; Solo Developers
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#475569]">
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Stop absorbing unpaid scope creep from unclear requests.
                    </li>
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Send crisp, polite clarification emails in under two minutes.
                    </li>
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Quote accurately with every confirmed requirement backed by
                      the client’s own words.
                    </li>
                  </ul>
                </CardContent>
              </Card>

              <Card className="bg-[#f9f8fc]">
                <CardContent className="p-7 space-y-4">
                  <div className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-[#ede9fe] text-[#4f46e5]">
                    <Users className="h-5 w-5" />
                  </div>
                  <h3 className="text-xl font-bold text-[#0f172a]">
                    For Small Dev Teams &amp; Project Managers
                  </h3>
                  <ul className="space-y-2.5 text-sm text-[#475569]">
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Maintain one honest audit trail across emails and replies.
                    </li>
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Catch contradictions between client messages before sprint
                      planning.
                    </li>
                    <li className="flex gap-2">
                      <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
                      Share consistent PDF sign-off briefs with designers,
                      engineers, and stakeholders.
                    </li>
                  </ul>
                </CardContent>
              </Card>
            </div>

            {/* Bottom CTA */}
            <div className="mt-14 rounded-3xl border border-[#ddd6fe] bg-[#f5f3ff] px-6 py-12 text-center sm:px-12">
              <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#0f172a]">
                Ready to turn your next client message into a verified brief?
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm sm:text-base text-[#475569]">
                Analyze your own message with Gemini AI, or open the pre-built
                Bakery demo right away—no account or credit card required.
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button size="lg" asChild>
                  <Link href="/brief/new">
                    Build Your First Brief
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="lg" variant="outline" asChild>
                  <Link href="/dashboard">Go to Dashboard</Link>
                </Button>
              </div>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  );
}
