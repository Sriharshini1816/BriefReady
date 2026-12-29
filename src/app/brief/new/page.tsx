import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { NewBriefClient } from "@/components/brief/new-brief-client";

export default function NewBriefPage() {
  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8fc]">
      <SiteHeader variant="app" />
      <div className="flex-1">
        <NewBriefClient />
      </div>
      <SiteFooter />
    </div>
  );
}
