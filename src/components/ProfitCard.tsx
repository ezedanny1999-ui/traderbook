import Link from "next/link";
import { formatNaira, type totals } from "@/lib/money";

type Totals = ReturnType<typeof totals>;

/** Big green card: real profit, with the sum that produces it. */
export default function ProfitCard({ t, title }: { t: Totals; title: string }) {
  const loss = t.profit < 0;
  return (
    <section className={`mt-6 rounded-3xl p-6 text-white ${loss ? "bg-[#7f1d1d]" : "bg-brand"}`}>
      <p className="text-white/80">{loss ? title.replace("profit", "loss") : title}</p>
      <p className="mt-1 text-4xl font-extrabold">{formatNaira(Math.abs(t.profit))}</p>

      <dl className="mt-4 space-y-1.5 rounded-2xl bg-white/10 p-4 text-sm">
        <Row label="Sales" value={formatNaira(t.sales)} />
        <Row label="− Cost of goods sold" value={formatNaira(t.costOfGoods)} />
        <Row label="− Running costs" value={formatNaira(t.runningCosts)} hint="transport, fuel, rent…" />
        <div className="my-1 border-t border-white/20" />
        <Row label={loss ? "= Loss" : "= Profit"} value={formatNaira(Math.abs(t.profit))} bold />
      </dl>

      {t.salesWithoutCost > 0 && (
        <p className="mt-3 rounded-xl bg-amber-300/20 p-3 text-sm text-amber-50">
          {formatNaira(t.salesWithoutCost)} of sales have no cost price yet, so profit may be too high.{" "}
          <Link href="/prices" className="font-semibold underline">
            Add cost prices
          </Link>
        </p>
      )}

      <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div className="rounded-2xl bg-white/10 p-3">
          <p className="text-white/70">Stock bought</p>
          <p className="text-lg font-bold">{formatNaira(t.stockBought)}</p>
        </div>
        <div className="rounded-2xl bg-white/10 p-3">
          <p className="text-white/70">Cash (in − out)</p>
          <p className="text-lg font-bold">
            {t.cash < 0 ? "−" : ""}
            {formatNaira(Math.abs(t.cash))}
          </p>
        </div>
      </div>

      {t.personal > 0 && (
        <div className="mt-3 rounded-2xl bg-white/10 p-4 text-sm">
          <Row label="Profit" value={formatNaira(t.profit)} />
          <Row label="− Money you took for yourself" value={formatNaira(t.personal)} hint="food, family…" />
          <div className="my-1 border-t border-white/20" />
          <Row
            label={t.leftToGrow >= 0 ? "= Left to grow your business" : "= Taken from your capital"}
            value={formatNaira(Math.abs(t.leftToGrow))}
            bold
          />
          {t.leftToGrow < 0 && (
            <p className="mt-3 rounded-xl bg-amber-300/25 p-3 text-amber-50">
              ⚠️ You took more for yourself than the business made. Careful, this money is coming from your
              capital, the money you use to buy goods.
            </p>
          )}
        </div>
      )}
    </section>
  );
}

function Row({ label, value, hint, bold }: { label: string; value: string; hint?: string; bold?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-2 ${bold ? "text-base font-bold" : ""}`}>
      <dt className={bold ? "" : "text-white/80"}>
        {label}
        {hint && <span className="ml-1 text-xs text-white/50">({hint})</span>}
      </dt>
      <dd className="font-semibold">{value}</dd>
    </div>
  );
}
