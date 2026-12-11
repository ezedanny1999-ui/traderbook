import { entryLabel, formatNaira, startOfLagosDay, totals, type EntryRow } from "@/lib/money";

const dayLabel = new Intl.DateTimeFormat("en-NG", { timeZone: "Africa/Lagos", weekday: "short" });
const dateLabel = new Intl.DateTimeFormat("en-NG", {
  timeZone: "Africa/Lagos",
  weekday: "long",
  day: "numeric",
  month: "long",
});

export type DayPoint = { day: string; moneyIn: number; moneyOut: number };
export type Ranked = { name: string; kobo: number; count: number };

/** Money in / out per Lagos day for the last 7 days, in Naira (for the chart). */
export function last7Days(entries: EntryRow[], now = new Date()): DayPoint[] {
  const points: DayPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const start = startOfLagosDay(i, now).getTime();
    const end = start + 24 * 60 * 60 * 1000;
    const inDay = entries.filter((e) => {
      const t = new Date(e.occurred_at).getTime();
      return t >= start && t < end;
    });
    const t = totals(inDay);
    points.push({
      day: i === 0 ? "Today" : dayLabel.format(new Date(start + 12 * 3600 * 1000)),
      moneyIn: t.sales / 100,
      moneyOut: t.expenses / 100,
    });
  }
  return points;
}

function rank(entries: EntryRow[], key: (e: EntryRow) => string | null): Ranked[] {
  const map = new Map<string, Ranked>();
  for (const e of entries) {
    const name = (key(e) ?? "other").toLowerCase();
    const r = map.get(name) ?? { name, kobo: 0, count: 0 };
    r.kobo += Number(e.amount_kobo);
    r.count += 1;
    map.set(name, r);
  }
  return [...map.values()].sort((a, b) => b.kobo - a.kobo);
}

export const topItems = (entries: EntryRow[]) =>
  rank(entries.filter((e) => e.type === "sale"), (e) => e.item ?? e.note ?? "other");

export const topExpenses = (entries: EntryRow[]) =>
  rank(entries.filter((e) => e.type === "expense"), (e) => e.category ?? "other");

function since(entries: EntryRow[], start: Date, end?: Date) {
  return entries.filter((e) => {
    const t = new Date(e.occurred_at).getTime();
    return t >= start.getTime() && (!end || t < end.getTime());
  });
}

function periodFacts(label: string, list: EntryRow[]) {
  const t = totals(list);
  return {
    period: label,
    sales: formatNaira(t.sales),
    cost_of_goods_sold: formatNaira(t.costOfGoods),
    gross_profit: formatNaira(t.grossProfit),
    running_costs_excluding_stock: formatNaira(t.runningCosts),
    real_profit: formatNaira(t.profit),
    real_profit_is_a_loss: t.profit < 0,
    sales_with_no_cost_price_yet: formatNaira(t.salesWithoutCost),
    stock_bought: formatNaira(t.stockBought),
    money_taken_for_personal_use: formatNaira(t.personal),
    left_to_grow_business_after_personal: formatNaira(t.leftToGrow),
    took_more_than_profit_warning: t.personal > 0 && t.leftToGrow < 0,
    all_money_out: formatNaira(t.expenses),
    cash_in_minus_out: formatNaira(t.cash),
    number_of_sales: list.filter((e) => e.type === "sale").length,
    number_of_expenses: list.filter((e) => e.type === "expense").length,
    sales_by_item: topItems(list).map((r) => ({ item: r.name, total: formatNaira(r.kobo), times: r.count })),
    expenses_by_category: topExpenses(list).map((r) => ({ category: r.name, total: formatNaira(r.kobo), times: r.count })),
  };
}

/**
 * Every number the AI might need, computed here in code.
 * The AI only reads these facts; it never does arithmetic itself.
 */
export function buildFacts(entries: EntryRow[], now = new Date()) {
  const today = startOfLagosDay(0, now);
  const yesterday = startOfLagosDay(1, now);
  return {
    today_is: dateLabel.format(now),
    periods: [
      periodFacts("today", since(entries, today)),
      periodFacts("yesterday", since(entries, yesterday, today)),
      periodFacts("this week (last 7 days, including today)", since(entries, startOfLagosDay(6, now))),
      periodFacts("last 30 days", since(entries, startOfLagosDay(29, now))),
    ],
    daily_last_7_days: last7Days(entries, now).map((d) => ({
      day: d.day,
      money_in: formatNaira(d.moneyIn * 100),
      money_out: formatNaira(d.moneyOut * 100),
      cash_in_minus_out: formatNaira((d.moneyIn - d.moneyOut) * 100),
    })),
    recent_entries: entries.slice(0, 30).map((e) => ({
      when: new Intl.DateTimeFormat("en-NG", {
        timeZone: "Africa/Lagos",
        weekday: "short",
        hour: "numeric",
        minute: "2-digit",
      }).format(new Date(e.occurred_at)),
      type: e.type === "sale" ? "money in (sale)" : "money out (expense)",
      what: entryLabel(e),
      amount: formatNaira(e.amount_kobo),
    })),
  };
}
