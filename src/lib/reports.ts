import type { SupabaseClient } from "@supabase/supabase-js";
import { topExpenses, topItems } from "@/lib/insights";
import { formatNaira, totals, type EntryRow } from "@/lib/money";
import { buckets, type Period } from "@/lib/periods";

const COLUMNS = "id, type, amount_kobo, cost_kobo, item, quantity, unit, category, note, occurred_at";

/**
 * All entries between two dates, fetched page by page (the API returns at most 1,000 rows a call).
 * With the user's own client RLS already limits rows to them; with the admin client pass userId.
 */
export async function fetchEntriesBetween(
  db: SupabaseClient,
  start: Date,
  end: Date,
  userId?: string,
): Promise<EntryRow[]> {
  const page = 1000;
  const rows: EntryRow[] = [];
  for (let from = 0; from < 50000; from += page) {
    let q = db
      .from("entries")
      .select(COLUMNS)
      .gte("occurred_at", start.toISOString())
      .lt("occurred_at", end.toISOString())
      .order("occurred_at", { ascending: true })
      .range(from, from + page - 1);
    if (userId) q = q.eq("user_id", userId);
    const { data, error } = await q;
    if (error) throw error;
    rows.push(...((data ?? []) as EntryRow[]));
    if (!data || data.length < page) break;
  }
  return rows;
}

/** % change from a to b, or null when there is nothing to compare with. */
export function change(prev: number, now: number): number | null {
  if (prev === 0) return null;
  return Math.round(((now - prev) / Math.abs(prev)) * 100);
}

export function buildReport(period: Period, entries: EntryRow[], prevEntries: EntryRow[]) {
  const t = totals(entries);
  const prev = totals(prevEntries);
  const series = buckets(period).map((b) => {
    const inB = entries.filter((e) => {
      const time = new Date(e.occurred_at).getTime();
      return time >= b.start.getTime() && time < b.end.getTime();
    });
    const bt = totals(inB);
    return { day: b.label, moneyIn: bt.sales / 100, moneyOut: bt.expenses / 100, profit: bt.profit };
  });
  const activeDays = new Set(
    entries.map((e) => new Date(new Date(e.occurred_at).getTime() + 3600000).toISOString().slice(0, 10)),
  ).size;
  const best = series.reduce((a, b) => (b.profit > a.profit ? b : a), series[0]);
  return {
    period,
    entries,
    totals: t,
    prev,
    series,
    items: topItems(entries),
    expenses: topExpenses(entries),
    entryCount: entries.length,
    activeDays,
    bestBucket: best && best.profit > 0 ? best : null,
  };
}

export type Report = ReturnType<typeof buildReport>;

/** Every figure the AI may mention, already calculated and formatted. */
export function reportFacts(r: Report, businessName: string) {
  const pct = (a: number, b: number) => {
    const c = change(a, b);
    return c === null ? "no earlier data to compare" : `${c > 0 ? "+" : ""}${c}%`;
  };
  return {
    business: businessName,
    period: r.period.label,
    period_still_running: r.period.isCurrent,
    compared_with: r.period.prevLabel,
    days_with_records: r.activeDays,
    sales: formatNaira(r.totals.sales),
    cost_of_goods_sold: formatNaira(r.totals.costOfGoods),
    running_costs: formatNaira(r.totals.runningCosts),
    real_profit: formatNaira(r.totals.profit),
    real_profit_is_a_loss: r.totals.profit < 0,
    money_taken_for_personal_use: formatNaira(r.totals.personal),
    left_to_grow_business: formatNaira(r.totals.leftToGrow),
    took_more_than_profit_warning: r.totals.personal > 0 && r.totals.leftToGrow < 0,
    stock_bought: formatNaira(r.totals.stockBought),
    sales_with_no_cost_price: formatNaira(r.totals.salesWithoutCost),
    previous_sales: formatNaira(r.prev.sales),
    previous_real_profit: formatNaira(r.prev.profit),
    sales_change: pct(r.prev.sales, r.totals.sales),
    profit_change: pct(r.prev.profit, r.totals.profit),
    running_costs_change: pct(r.prev.runningCosts, r.totals.runningCosts),
    best_sellers: r.items.slice(0, 3).map((i) => ({ item: i.name, sales: formatNaira(i.kobo) })),
    biggest_costs: r.expenses
      .filter((e) => e.name !== "stock")
      .slice(0, 3)
      .map((e) => ({ category: e.name, total: formatNaira(e.kobo) })),
    best_day_or_month: r.bestBucket
      ? { [r.period.granularity === "day" ? "day_of_month" : "month"]: r.bestBucket.day, profit: formatNaira(r.bestBucket.profit) }
      : null,
  };
}
