import Link from "next/link";
import { redirect } from "next/navigation";
import { LogOut } from "lucide-react";
import { signOut } from "@/app/actions";
import BottomNav from "@/components/BottomNav";
import EntryList from "@/components/EntryList";
import RecordBox from "@/components/RecordBox";
import { formatNaira, startOfLagosDay, totals, type EntryRow } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

export default async function HomePage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  const { data: profile } = await supabase
    .from("profiles")
    .select("business_name")
    .eq("id", user!.id)
    .maybeSingle();

  if (!profile?.business_name) redirect("/onboarding");

  const { data } = await supabase
    .from("entries")
    .select("id, type, amount_kobo, item, quantity, unit, category, note, occurred_at")
    .gte("occurred_at", startOfLagosDay().toISOString())
    .order("occurred_at", { ascending: false });
  const today = (data ?? []) as EntryRow[];
  const t = totals(today);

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

      <section className="mt-6 rounded-3xl bg-brand p-6 text-white">
        <p className="text-white/80">Today&apos;s profit</p>
        <p className="mt-1 text-4xl font-extrabold">{formatNaira(t.profit)}</p>
        <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-white/70">Money in</p>
            <p className="text-lg font-bold">{formatNaira(t.sales)}</p>
          </div>
          <div className="rounded-2xl bg-white/10 p-3">
            <p className="text-white/70">Money out</p>
            <p className="text-lg font-bold">{formatNaira(t.expenses)}</p>
          </div>
        </div>
      </section>

      <RecordBox />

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
