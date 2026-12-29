import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";

export function SiteFooter() {
  return (
    <footer className="border-t border-[#e4e2f0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
          <div className="space-y-2">
            <BrandLogo href="/" showTag />
            <p className="text-sm text-[#52607a] max-w-md">
              Turn unclear client messages into clear, actionable project briefs.
            </p>
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#3730a3]">
              <ShieldCheck className="h-3.5 w-3.5" />
              Core Rule: No Quote, No Confirmation
            </div>
          </div>

          <div className="flex flex-wrap gap-6 text-sm font-medium text-[#52607a]">
            <Link href="/dashboard" className="hover:text-[#4f46e5] transition-colors">
              Dashboard
            </Link>
            <Link href="/brief/new" className="hover:text-[#4f46e5] transition-colors">
              New Brief
            </Link>
            <Link href="/#statuses" className="hover:text-[#4f46e5] transition-colors">
              Four Statuses
            </Link>
            <Link href="/#how-it-works" className="hover:text-[#4f46e5] transition-colors">
              How It Works
            </Link>
          </div>
        </div>
        <div className="mt-8 border-t border-[#efedf7] pt-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between text-xs text-[#64748b]">
          <p>© {new Date().getFullYear()} BriefReady — Built by Team TwinTech.</p>
          <p>
            Projects are saved locally in your browser. AI requests run securely
            server-side via Google Gemini.
          </p>
        </div>
      </div>
    </footer>
  );
}
