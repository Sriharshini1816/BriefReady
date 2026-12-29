import { NextResponse } from "next/server";
import { getConfiguredModel, stripMatchingQuotes } from "@/lib/ai/gemini-client";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const configured = Boolean(stripMatchingQuotes(process.env.GEMINI_API_KEY ?? ""));
  const model = getConfiguredModel();
  return NextResponse.json({
    geminiConfigured: configured,
    model: configured ? model : null,
  });
}
