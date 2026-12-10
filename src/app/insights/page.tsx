import Link from "next/link";
import { redirect } from "next/navigation";
import AskBox from "@/components/AskBox";
import BottomNav from "@/components/BottomNav";
import ConnectTelegram from "@/components/ConnectTelegram";
import SummaryCard from "@/components/SummaryCard";
import WeekChart from "@/components/WeekChart";
import { loadBooks } from "@/lib/data";
import { last7Days, topExpenses, topItems } from "@/lib/insights";
import { formatNaira, startOfLagosDay, totals } from "@/lib/money";

export default async function InsightsPage() {
  const books = await loadBooks();
  if (!books) redirect("/login");
  if (!books.businessName) redirect("/onboarding");

  const weekStart = startOfLagosDay(6).getTime();
  const week = books.entries.filter((e) => new Date(e.occurred_at).getTime() >= weekStart);
  const t = totals(week);
  const items = topItems(week).slice(0, 5);
  const expenses = topExpenses(week).slice(0, 5);
  const maxItem = items[0]?.kobo ?? 1;
  const maxExpense = expenses[0]?.kobo ?? 1;

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28">
        <header>
          <p className="text-sm text-foreground/60">{books.businessName}</p>
          <h1 className="text-2xl font-extrabold">Insights</h1>
        </header>

        <SummaryCard />

        <section className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
          <div className="flex items-baseline justify-between">
            <h2 className="text-lg font-bold">Last 7 days</h2>
            <p className={`font-bold ${t.profit >= 0 ? "text-money-in" : "text-money-out"}`}>
              {t.profit >= 0 ? "Profit " : "Loss "}
              {formatNaira(Math.abs(t.profit))}
            </p>
          </div>
          <div className="mt-1 flex gap-4 text-sm">
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-money-in" /> In {formatNaira(t.sales)}
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-money-out" /> Out {formatNaira(t.expenses)}
            </span>
          </div>
          <div className="mt-4">
            <WeekChart data={last7Days(books.entries)} />
          </div>
        </section>

        <AskBox />

        <section className="grid gap-4">
          <RankCard
            title="Best sellers this week"
            empty="No sales recorded this week yet."
            rows={items}
            max={maxItem}
            color="bg-money-in"
          />
          <RankCard
            title="Where your money went"
            empty="No expenses recorded this week."
            rows={expenses}
            max={maxExpense}
            color="bg-money-out"
          />
        </section>

        <Link
          href="/prices"
          className="flex items-center justify-between rounded-3xl bg-white p-5 font-semibold shadow-sm ring-1 ring-black/5"
        >
          <span>🏷️ My cost prices</span>
          <span className="text-brand">→</span>
        </Link>

        <ConnectTelegram linked={books.telegramLinked} />
      </main>
      <BottomNav />
    </>
  );
}

function RankCard({
  title,
  empty,
  rows,
  max,
  color,
}: {
  title: string;
  empty: string;
  rows: { name: string; kobo: number; count: number }[];
  max: number;
  color: string;
}) {
  return (
    <div className="rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5">
      <h2 className="text-lg font-bold">{title}</h2>
      {rows.length === 0 ? (
        <p className="mt-2 text-foreground/60">{empty}</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {rows.map((r) => (
            <li key={r.name}>
              <div className="flex justify-between text-sm">
                <span className="font-semibold capitalize">{r.name}</span>
                <span className="font-semibold">{formatNaira(r.kobo)}</span>
              </div>
              <div className="mt-1 h-2.5 rounded-full bg-background">
                <div
                  className={`h-2.5 rounded-full ${color}`}
                  style={{ width: `${Math.max(4, (r.kobo / max) * 100)}%` }}
                />
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
