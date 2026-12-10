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
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
  occurred_at: string;
};

export function totals(entries: Pick<EntryRow, "type" | "amount_kobo">[]) {
  let sales = 0;
  let expenses = 0;
  for (const e of entries) {
    if (e.type === "sale") sales += Number(e.amount_kobo);
    else expenses += Number(e.amount_kobo);
  }
  return { sales, expenses, profit: sales - expenses };
}

/** Human label for an entry, e.g. "6 carton chicken" or "Transport". */
export function entryLabel(e: Pick<EntryRow, "type" | "item" | "quantity" | "unit" | "category" | "note">) {
  const qty = e.quantity ? `${e.quantity}${e.unit ? ` ${e.unit}` : ""} ` : "";
  const main = e.item || e.category || e.note || (e.type === "sale" ? "Sale" : "Expense");
  const text = `${qty}${main}`.trim();
  return text.charAt(0).toUpperCase() + text.slice(1);
}
