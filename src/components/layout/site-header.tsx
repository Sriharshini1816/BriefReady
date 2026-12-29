"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Plus, X, LayoutDashboard } from "lucide-react";
import { BrandLogo } from "@/components/layout/brand-logo";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface SiteHeaderProps {
  variant?: "landing" | "app";
}

export function SiteHeader({ variant = "app" }: SiteHeaderProps) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navLinks =
    variant === "landing"
      ? [
          { href: "#features", label: "Features" },
          { href: "#statuses", label: "Four Statuses" },
          { href: "#how-it-works", label: "How It Works" },
          { href: "/dashboard", label: "Dashboard" },
        ]
      : [
          { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
          { href: "/brief/new", label: "New Brief", icon: Plus },
        ];

  return (
    <header className="sticky top-0 z-40 w-full border-b border-[#e4e2f0]/90 bg-white/90 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <BrandLogo href="/" showTag={variant === "landing"} />

        <nav
          className="hidden md:flex items-center gap-1"
          aria-label="Primary navigation"
        >
          {navLinks.map((link) => {
            const active =
              !link.href.startsWith("#") && pathname === link.href;
            return (
              <Link
                key={link.href}
                href={link.href}
                className={cn(
                  "rounded-lg px-3.5 py-2 text-sm font-semibold transition-colors",
                  active
                    ? "bg-[#ede9fe] text-[#3730a3]"
                    : "text-[#475569] hover:bg-[#f3f1fb] hover:text-[#0f172a]"
                )}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="hidden md:flex items-center gap-2.5">
          {variant === "landing" ? (
            <>
              <Button variant="ghost" size="sm" asChild>
                <Link href="/dashboard">Open App</Link>
              </Button>
              <Button size="sm" asChild>
                <Link href="/brief/new">Build Your First Brief</Link>
              </Button>
            </>
          ) : (
            <Button size="sm" asChild>
              <Link href="/brief/new">
                <Plus className="h-4 w-4" />
                Create New Brief
              </Link>
            </Button>
          )}
        </div>

        <button
          type="button"
          className="inline-flex md:hidden items-center justify-center rounded-lg p-2 text-[#475569] hover:bg-[#f3f1fb]"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-label="Toggle navigation menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#e4e2f0] bg-white px-4 pb-4 pt-3 space-y-1.5">
          {navLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              onClick={() => setMobileOpen(false)}
              className="block rounded-lg px-3 py-2 text-sm font-semibold text-[#334155] hover:bg-[#f3f1fb]"
            >
              {link.label}
            </Link>
          ))}
          <div className="pt-2">
            <Button className="w-full" asChild>
              <Link href="/brief/new" onClick={() => setMobileOpen(false)}>
                {variant === "landing"
                  ? "Build Your First Brief"
                  : "Create New Brief"}
              </Link>
            </Button>
          </div>
        </div>
      )}
    </header>
  );
}
