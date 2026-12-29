import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { DashboardClient } from "@/components/dashboard/dashboard-client";

export default function DashboardPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8fc]">
      <SiteHeader variant="app" />
      <div className="flex-1">
        <DashboardClient />
      </div>
      <SiteFooter />
    </div>
  );
}
