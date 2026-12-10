import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import EntryList from "@/components/EntryList";
import { formatNaira, startOfLagosDay, totals, type EntryRow } from "@/lib/money";
import { createClient } from "@/lib/supabase/server";

const RANGES = [
  { key: "today", label: "Today", daysAgo: 0 },
  { key: "week", label: "7 days", daysAgo: 6 },
  { key: "all", label: "All", daysAgo: null },
] as const;

export default async function LedgerPage({ searchParams }: PageProps<"/ledger">) {
  const { range: rawRange } = await searchParams;
  const range = RANGES.find((r) => r.key === rawRange) ?? RANGES[1];

  const supabase = await createClient();
  let query = supabase
    .from("entries")
    .select("id, type, amount_kobo, cost_kobo, item, quantity, unit, category, note, occurred_at")
    .order("occurred_at", { ascending: false })
    .limit(500);
  if (range.daysAgo !== null) {
    query = query.gte("occurred_at", startOfLagosDay(range.daysAgo).toISOString());
  }
  const { data } = await query;
  const entries = (data ?? []) as EntryRow[];
  const t = totals(entries);

  return (
    <>
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col px-5 pt-8 pb-28">
      <header className="flex items-center gap-3">
        <Link
          href="/home"
          aria-label="Back"
          className="flex h-11 w-11 items-center justify-center rounded-xl bg-white ring-1 ring-black/5"
        >
          <ArrowLeft size={20} />
        </Link>
        <h1 className="text-2xl font-extrabold">My books</h1>
      </header>

      <nav className="mt-6 grid grid-cols-3 gap-2 rounded-2xl bg-white p-1 ring-1 ring-black/5">
        {RANGES.map((r) => (
          <Link
            key={r.key}
            href={`/ledger?range=${r.key}`}
            className={`rounded-xl py-2.5 text-center font-semibold ${
              r.key === range.key ? "bg-brand text-white" : "text-foreground/60"
            }`}
          >
            {r.label}
          </Link>
        ))}
      </nav>

      <section className="mt-4 grid grid-cols-3 gap-2 text-center">
        <div className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
          <p className="text-xs text-foreground/60">Money in</p>
          <p className="font-bold text-money-in">{formatNaira(t.sales)}</p>
        </div>
        <div className="rounded-2xl bg-white p-3 ring-1 ring-black/5">
          <p className="text-xs text-foreground/60">Money out</p>
          <p className="font-bold text-money-out">{formatNaira(t.expenses)}</p>
        </div>
        <div className="rounded-2xl bg-brand p-3 text-white">
          <p className="text-xs text-white/75">Profit</p>
          <p className="font-bold">{formatNaira(t.profit)}</p>
        </div>
      </section>

      <section className="mt-6">
        <EntryList
          entries={entries}
          back={`/ledger?range=${range.key}`}
          showDay={range.key !== "today"}
        />
      </section>
    </main>
    <BottomNav />
    </>
  );
}
