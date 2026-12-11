import { NextResponse } from "next/server";
import { writePeriodRecap } from "@/lib/agent";
import { resolvePeriod } from "@/lib/periods";
import { buildReport, fetchEntriesBetween, reportFacts } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });

  const body = await request.json().catch(() => null);
  const period = resolvePeriod(body?.period);
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();

  try {
    const [entries, prev] = await Promise.all([
      fetchEntriesBetween(supabase, period.start, period.end),
      fetchEntriesBetween(supabase, period.prevStart, period.prevEnd),
    ]);
    if (entries.length === 0) {
      return NextResponse.json({ recap: `Nothing recorded for ${period.label} yet.` });
    }
    const report = buildReport(period, entries, prev);
    const recap = await writePeriodRecap(
      { businessName: profile?.business_name ?? "", language: profile?.preferred_language ?? "en" },
      reportFacts(report, profile?.business_name ?? ""),
    );
    return NextResponse.json({ recap });
  } catch (err) {
    console.error("report recap failed", err);
    return NextResponse.json(
      { error: "The AI helper is not available right now. Try again in a minute." },
      { status: 503 },
    );
  }
}
