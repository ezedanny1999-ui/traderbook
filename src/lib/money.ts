const formatter = new Intl.NumberFormat("en-NG", {
  style: "currency",
  currency: "NGN",
  maximumFractionDigits: 0,
});

/** Format an amount stored in kobo as Naira, e.g. 4500000 → "₦45,000". */
export function formatNaira(kobo: number): string {
  return formatter.format(Math.round(kobo) / 100);
}

export function nairaToKobo(naira: number): number {
  return Math.round(naira * 100);
}

// Lagos is UTC+1 all year (no daylight saving).
const LAGOS_OFFSET_MS = 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** Start of the current day in Lagos, as a UTC Date. `daysAgo` moves it back. */
export function startOfLagosDay(daysAgo = 0, now = new Date()): Date {
  const lagosNow = now.getTime() + LAGOS_OFFSET_MS;
  const lagosMidnight = Math.floor(lagosNow / DAY_MS) * DAY_MS;
  return new Date(lagosMidnight - LAGOS_OFFSET_MS - daysAgo * DAY_MS);
}

export type EntryRow = {
  id: string;
  type: "sale" | "expense";
  amount_kobo: number;
  cost_kobo?: number | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
  occurred_at: string;
};

type TotalsInput = Pick<EntryRow, "type" | "amount_kobo"> & {
  category?: string | null;
  cost_kobo?: number | null;
};

/**
 * Money maths for a set of entries (all in kobo).
 * - cash: money in minus money out (including stock bought).
 * - profit: sales − cost of the goods sold − running costs (expenses that are not stock or personal).
 * - personal: money the trader took for themselves (not a business cost, still leaves the cash).
 *   Sales with no known cost are counted in `salesWithoutCost` so the UI can flag them.
 */
export function totals(entries: TotalsInput[]) {
  let sales = 0;
  let expenses = 0;
  let stockBought = 0;
  let personal = 0;
  let costOfGoods = 0;
  let salesWithoutCost = 0;
  for (const e of entries) {
    const amount = Number(e.amount_kobo);
    if (e.type === "sale") {
      sales += amount;
      if (e.cost_kobo != null) costOfGoods += Number(e.cost_kobo);
      else salesWithoutCost += amount;
    } else {
      expenses += amount;
      if (e.category === "stock") stockBought += amount;
      else if (e.category === "personal") personal += amount;
    }
  }
  const runningCosts = expenses - stockBought - personal;
  const grossProfit = sales - costOfGoods;
  return {
    sales,
    expenses,
    cash: sales - expenses,
    stockBought,
    personal,
    runningCosts,
    costOfGoods,
    grossProfit,
    profit: grossProfit - runningCosts,
    /** Profit minus what the owner took for themselves: what is really left to grow the business. */
    leftToGrow: grossProfit - runningCosts - personal,
    salesWithoutCost,
  };
}

/** Human label for an entry, e.g. "6 carton chicken" or "Transport". */
export function entryLabel(e: Pick<EntryRow, "type" | "item" | "quantity" | "unit" | "category" | "note">) {
  const qty = e.quantity ? `${e.quantity}${e.unit ? ` ${e.unit}` : ""} ` : "";
  const main = e.item || e.category || e.note || (e.type === "sale" ? "Sale" : "Expense");
  const text = `${qty}${main}`.trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
