import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import BottomNav from "@/components/BottomNav";
import RankCard from "@/components/RankCard";
import ReportActions from "@/components/ReportActions";
import WeekChart from "@/components/WeekChart";
import { formatNaira } from "@/lib/money";
import { PERIOD_KEYS } from "@/lib/periods";
import { change, type Report } from "@/lib/reports";

const generated = new Intl.DateTimeFormat("en-NG", {
  timeZone: "Africa/Lagos",
  day: "numeric",
  month: "long",
  year: "numeric",
});

export default function ReportView({ r, businessName }: { r: Report; businessName: string }) {
  const period = r.period;
  // Stock is shown on the main card; this list is the costs a trader can actually cut.
  const running = r.expenses.filter((e) => e.name !== "stock" && e.name !== "personal");
  const t = r.totals;
  const loss = t.profit < 0;

  const card = "rounded-3xl bg-white p-5 shadow-sm ring-1 ring-black/5 print:shadow-none print:ring-0 print:p-0";

  return (
    <>
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col gap-5 px-5 pt-8 pb-28 print:max-w-none print:gap-4 print:p-0">
        <header>
          <p className="text-sm text-foreground/60">{businessName}</p>
          <h1 className="text-2xl font-extrabold">
            <span className="print:hidden">Reports</span>
            <span className="hidden print:inline">Business statement: {period.label}</span>
          </h1>
          <p className="hidden text-sm text-foreground/60 print:block">
            Prepared with TraderBook on {generated.format(new Date())} from {r.entryCount} records over {r.activeDays}{" "}
            trading days. Amounts in Naira.
          </p>
        </header>

        <nav className="grid grid-cols-2 gap-2 rounded-2xl bg-white p-1 ring-1 ring-black/5 print:hidden">
          {PERIOD_KEYS.map((p) => (
            <Link
              key={p.key}
              href={`/reports?period=${p.key}`}
              className={`rounded-xl py-2.5 text-center font-semibold ${
                p.key === period.key ? "bg-brand text-white" : "text-foreground/60"
              }`}
            >
              {p.label}
            </Link>
          ))}
        </nav>

        <section
          className={`rounded-3xl p-6 text-white ${loss ? "bg-[#7f1d1d]" : "bg-brand"} print:bg-none print:p-0 print:text-black`}
        >
          <p className="text-white/80 print:text-black/70">
            {period.label}
            {period.isCurrent ? " so far" : ""}: {loss ? "loss" : "real profit"}
          </p>
          <p className="mt-1 text-4xl font-extrabold">{formatNaira(Math.abs(t.profit))}</p>
          <Change label={`vs ${period.prevLabel}`} prev={r.prev.profit} now={t.profit} />

          <dl className="mt-4 space-y-1.5 rounded-2xl bg-white/10 p-4 text-sm print:bg-transparent print:p-0 print:text-base">
            <Row label="Sales" value={formatNaira(t.sales)} />
            <Row label="− Cost of goods sold" value={formatNaira(t.costOfGoods)} />
            <Row label="− Running costs" value={formatNaira(t.runningCosts)} />
            <div className="my-1 border-t border-white/20 print:border-black/30" />
            <Row label={loss ? "= Loss" : "= Real profit"} value={formatNaira(Math.abs(t.profit))} bold />
            <Row label="− Money you took for yourself" value={formatNaira(t.personal)} />
            <Row
              label={t.leftToGrow >= 0 ? "= Left to grow your business" : "= Taken from your capital"}
              value={formatNaira(Math.abs(t.leftToGrow))}
              bold
            />
          </dl>
          <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-2xl bg-white/10 p-3 print:bg-transparent print:p-0">
              <p className="text-white/70 print:text-black/60">Stock bought</p>
              <p className="text-lg font-bold">{formatNaira(t.stockBought)}</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-3 print:bg-transparent print:p-0">
              <p className="text-white/70 print:text-black/60">Cash (in − out)</p>
              <p className="text-lg font-bold">
                {t.cash < 0 ? "−" : ""}
                {formatNaira(Math.abs(t.cash))}
              </p>
            </div>
          </div>
          {t.salesWithoutCost > 0 && (
            <p className="mt-3 rounded-xl bg-amber-300/20 p-3 text-sm print:bg-transparent print:p-0">
              {formatNaira(t.salesWithoutCost)} of sales have no cost price, so real profit may be higher than shown.
            </p>
          )}
        </section>

        {r.entryCount === 0 ? (
          <p className={`${card} text-center text-foreground/60`}>
            Nothing recorded for {period.label} yet.
          </p>
        ) : (
          <>
            <ReportActions period={period.key} label={period.label} />

            <section className={card}>
              <div className="flex items-baseline justify-between">
                <h2 className="text-lg font-bold">{period.granularity === "day" ? "Day by day" : "Month by month"}</h2>
                <p className="text-sm text-foreground/60">
                  Sales {formatNaira(t.sales)} <SmallChange prev={r.prev.sales} now={t.sales} />
                </p>
              </div>
              <div className="mt-1 flex gap-4 text-sm">
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-money-in" /> Money in
                </span>
                <span className="flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-money-out" /> Money out
                </span>
              </div>
              <div className="mt-4">
                <WeekChart data={r.series} />
              </div>
              {r.bestBucket && (
                <p className="mt-2 text-sm text-foreground/70">
                  Best {period.granularity === "day" ? `day: the ${ordinal(Number(r.bestBucket.day))}` : `month: ${r.bestBucket.day}`},
                  with {formatNaira(r.bestBucket.profit)} real profit.
                </p>
              )}
            </section>

            <div className="grid gap-4 print:grid-cols-2">
              <RankCard
                title="Best sellers"
                empty="No sales recorded."
                rows={r.items.slice(0, 5)}
                max={r.items[0]?.kobo ?? 1}
                color="bg-money-in"
              />
              <RankCard
                title="Running costs"
                empty="No running costs recorded."
                rows={running.slice(0, 5)}
                max={running[0]?.kobo ?? 1}
                color="bg-money-out"
              />
            </div>

            <p className="hidden text-xs text-foreground/60 print:block">
              Real profit = sales − cost of the goods sold − running costs (transport, fuel, rent, staff, electricity, other).
              Money the owner took for personal use is shown separately and is not a business cost. Figures are
              calculated from the trader&apos;s own daily records in TraderBook.
            </p>
          </>
        )}
      </main>
      <div className="print:hidden">
        <BottomNav />
      </div>
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-2 ${bold ? "text-base font-bold" : ""}`}>
      <dt className={bold ? "" : "text-white/80 print:text-black/70"}>{label}</dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}

function Change({ label, prev, now }: { label: string; prev: number; now: number }) {
  const c = change(prev, now);
  if (c === null) return <p className="mt-1 text-sm text-white/60 print:text-black/60">First period on record</p>;
  const up = c >= 0;
  return (
    <p className="mt-1 flex items-center gap-1 text-sm font-semibold text-white/90 print:text-black">
      {up ? <ArrowUpRight size={16} /> : <ArrowDownRight size={16} />}
      {up ? "+" : ""}
      {c}% {label}
    </p>
  );
}

function SmallChange({ prev, now }: { prev: number; now: number }) {
  const c = change(prev, now);
  if (c === null) return null;
  return (
    <span className={`font-semibold ${c >= 0 ? "text-money-in" : "text-money-out"}`}>
      ({c >= 0 ? "+" : ""}
      {c}%)
    </span>
  );
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
