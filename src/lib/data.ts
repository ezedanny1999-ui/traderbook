import { startOfLagosDay, type EntryRow } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const COLUMNS = "id, type, amount_kobo, item, quantity, unit, category, note, occurred_at";

/** The signed-in user, their profile and their last 30 days of entries (RLS-scoped). */
export async function loadBooks() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const [{ data: profile }, { data: entries }] = await Promise.all([
    supabase
      .from("profiles")
      .select("business_name, preferred_language")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("entries")
      .select(COLUMNS)
      .gte("occurred_at", startOfLagosDay(29).toISOString())
      .order("occurred_at", { ascending: false })
      .limit(2000),
  ]);

  return {
    user,
    businessName: profile?.business_name ?? "",
    language: profile?.preferred_language ?? "en",
    entries: (entries ?? []) as EntryRow[],
  };
}
