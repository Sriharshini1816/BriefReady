import { SiteHeader } from "@/components/layout/site-header";
import { SiteFooter } from "@/components/layout/site-footer";
import { BriefWorkspaceClient } from "@/components/brief/brief-workspace-client";

export default async function BriefDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;

  return (
    <div className="min-h-screen flex flex-col bg-[#f9f8fc]">
      <SiteHeader variant="app" />
      <div className="flex-1">
        <BriefWorkspaceClient projectId={id} />
      </div>
      <SiteFooter />
    </div>
  );
}
