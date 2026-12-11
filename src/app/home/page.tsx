import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions";
import BottomNav from "@/components/BottomNav";
import EntryList from "@/components/EntryList";
import PriceCheckCard from "@/components/PriceCheckCard";
import ProfitCard from "@/components/ProfitCard";
import RecordBox from "@/components/RecordBox";
import { lagosDate, loadCosts } from "@/lib/costs";
import { startOfLagosDay, totals, type EntryRow } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user!.id)
    .maybeSingle();

  if (!profile?.business_name) redirect("/onboarding");

  const [{ data }, costs] = await Promise.all([
    supabase
      .from("entries")
      .select("id, type, amount_kobo, cost_kobo, item, quantity, unit, category, note, occurred_at")
      .gte("occurred_at", startOfLagosDay().toISOString())
      .order("occurred_at", { ascending: false }),
    loadCosts(supabase, user!.id),
  ]);
  const today = (data ?? []) as EntryRow[];
  const t = totals(today);
  // Ask only if there are prices, none was set today, and the trader hasn't confirmed today.
  const todayStr = lagosDate();
  const anyPriceSetToday = Object.values(costs).some((c) => lagosDate(new Date(c.updated_at)) === todayStr);
  const needsPriceCheck =
    Object.keys(costs).length > 0 && !anyPriceSetToday && profile.prices_checked_on !== todayStr;

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-8 pb-28">
        <header className="flex items-center justify-between">
          <div>
            <p className="text-sm text-foreground/60">Welcome back</p>
            <h1 className="text-2xl font-extrabold">{profile.business_name}</h1>
          </div>
          <form action={signOut}>
            <button
              type="submit"
              aria-label="Sign out"
              className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-foreground/70 ring-1 ring-black/5"
            >
              <LogOut size={20} />
            </button>
          </form>
        </header>

        {needsPriceCheck && <PriceCheckCard costs={costs} />}

        <ProfitCard t={t} title="Today's profit" />

        <RecordBox costs={costs} />

        <section className="mt-8">
          <div className="mb-3 flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Today</h2>
            <Link href="/ledger" className="font-medium text-brand">
              See all →
            </Link>
          </div>
          <EntryList entries={today.slice(0, 10)} back="/home" />
        </section>
      </main>
      <BottomNav />
    </>
  );
}
