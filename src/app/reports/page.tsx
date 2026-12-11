import { redirect } from "next/navigation";
import ReportView from "@/components/ReportView";
import { resolvePeriod } from "@/lib/periods";
import { buildReport, fetchEntriesBetween } from "@/lib/reports";
import { createClient } from "@/lib/supabase/server";

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  const { period: raw } = await searchParams;
  const period = resolvePeriod(raw);

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle();
  if (!profile?.business_name) redirect("/onboarding");

  const [entries, prevEntries] = await Promise.all([
    fetchEntriesBetween(supabase, period.start, period.end),
    fetchEntriesBetween(supabase, period.prevStart, period.prevEnd),
  ]);
  const r = buildReport(period, entries, prevEntries);
  return <ReportView r={r} businessName={profile.business_name} />;
}
