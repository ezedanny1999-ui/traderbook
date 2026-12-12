import { complete, LANGUAGE_NAMES } from "@/lib/llm";
import { formatNaira, startOfLagosDay, totals, type EntryRow } from "@/lib/money";
import { change, type Report } from "@/lib/reports";

/**
 * Recaps as short lists, built in code from the books. Traders scan lists; they don't read paragraphs.
 * Only the final one-line tip comes from the AI, and the list still works if the AI is down.
 */

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

function plural(unit: string, qty: number) {
  return qty === 1 || unit.endsWith("s") ? unit : `${unit}s`;
}

type Line = { label: string; kobo: number };

/** Sales grouped by item, biggest first: "Chicken (6 cartons)". */
function soldLines(entries: EntryRow[]): Line[] {
  const map = new Map<string, { kobo: number; qty: number; unit: string | null; mixed: boolean }>();
  for (const e of entries) {
    if (e.type !== "sale") continue;
    const name = (e.item || e.note || "other sales").toLowerCase();
    const row = map.get(name) ?? { kobo: 0, qty: 0, unit: e.unit, mixed: false };
    row.kobo += Number(e.amount_kobo);
    if (e.quantity) row.qty += Number(e.quantity);
    if (e.unit && row.unit && e.unit.replace(/s$/, "") !== row.unit.replace(/s$/, "")) row.mixed = true;
    if (!row.unit) row.unit = e.unit;
    map.set(name, row);
  }
  return [...map.entries()]
    .sort((a, b) => b[1].kobo - a[1].kobo)
    .map(([name, r]) => ({
      label:
        r.qty > 0 && !r.mixed
          ? `${cap(name)} (${r.qty}${r.unit ? ` ${plural(r.unit.replace(/s$/, ""), r.qty)}` : ""})`
          : cap(name),
      kobo: r.kobo,
    }));
}

/** Expenses of one kind grouped by a label, biggest first. */
function groupLines(entries: EntryRow[], pick: (e: EntryRow) => boolean, label: (e: EntryRow) => string): Line[] {
  const map = new Map<string, number>();
  for (const e of entries) {
    if (e.type !== "expense" || !pick(e)) continue;
    const key = cap(label(e).toLowerCase());
    map.set(key, (map.get(key) ?? 0) + Number(e.amount_kobo));
  }
  return [...map.entries()].sort((a, b) => b[1] - a[1]).map(([l, kobo]) => ({ label: l, kobo }));
}

const bullet = (l: Line) => `• ${l.label} — ${formatNaira(l.kobo)}`;

function bookLines(entries: EntryRow[], opts: { maxItems?: number } = {}) {
  const t = totals(entries);
  const max = opts.maxItems ?? 8;
  const sold = soldLines(entries);
  const running = groupLines(
    entries,
    (e) => e.category !== "stock" && e.category !== "personal",
    (e) => e.category || "other",
  );
  const personal = groupLines(entries, (e) => e.category === "personal", (e) => e.item || e.note || "personal");
  const more = (list: Line[]) => {
    if (list.length <= max) return list.map(bullet);
    const rest = list.slice(max - 1).reduce((s, l) => s + l.kobo, 0);
    return [...list.slice(0, max - 1).map(bullet), bullet({ label: `Others (${list.length - max + 1})`, kobo: rest })];
  };

  const lines: string[] = [];
  if (sold.length) {
    lines.push("SOLD", ...more(sold), `Total sales — ${formatNaira(t.sales)}`, "");
  } else {
    lines.push("SOLD", "• Nothing recorded", "");
  }
  const costLines = [
    ...(t.costOfGoods > 0 ? [bullet({ label: "Goods sold (cost)", kobo: t.costOfGoods })] : []),
    ...more(running),
  ];
  if (costLines.length) lines.push("COSTS", ...costLines, "");
  lines.push(`${t.profit < 0 ? "❗ LOSS" : "✅ PROFIT"} — ${formatNaira(Math.abs(t.profit))}`);
  if (t.salesWithoutCost > 0) {
    lines.push(`(${formatNaira(t.salesWithoutCost)} of sales have no cost price yet)`);
  }
  if (personal.length) {
    lines.push("", "TAKEN FOR YOURSELF", ...more(personal));
    lines.push(
      t.leftToGrow < 0
        ? `⚠️ Taken from capital — ${formatNaira(Math.abs(t.leftToGrow))}`
        : `➡️ Left to grow business — ${formatNaira(t.leftToGrow)}`,
    );
  }
  if (t.stockBought > 0) lines.push("", `📦 Stock bought — ${formatNaira(t.stockBought)}`);
  return { lines, t, sold, running };
}

/** One short tip from the AI, or nothing if the AI is unavailable. */
async function tip(language: string, facts: Record<string, unknown>): Promise<string | null> {
  try {
    const text = await complete(
      `You give a small Nigerian trader ONE practical business tip based only on the FACTS JSON.
Maximum 12 words, in ${LANGUAGE_NAMES[language] ?? "simple English"}. No numbers, no greeting, no markdown, no quotes. If warning_took_more_than_profit is true, the tip must be about not eating into capital.

FACTS:
${JSON.stringify(facts)}`,
      "Give the tip.",
    );
    const one = text.split("\n").map((s) => s.trim()).find(Boolean);
    return one ? one.replace(/^["'💡\s-]+|["']+$/g, "").slice(0, 120) : null;
  } catch {
    return null;
  }
}

/** Today's books as a list, for the 8pm recap, /summary and the app's summary button. */
export async function dailyRecap(books: { businessName: string; language: string; entries: EntryRow[] }) {
  const start = startOfLagosDay().getTime();
  const today = books.entries.filter((e) => new Date(e.occurred_at).getTime() >= start);
  const header = `🌙 Today — ${books.businessName}`;
  if (today.length === 0) {
    return `${header}\n\nNothing recorded today yet.\nTell me what you sold or spent and I'll keep your books.`;
  }
  const { lines, t, sold, running } = bookLines(today);
  const advice = await tip(books.language, {
    sales: t.sales,
    profit: t.profit,
    best_seller: sold[0]?.label,
    biggest_running_cost: running[0]?.label,
    personal: t.personal,
    warning_took_more_than_profit: t.personal > 0 && t.leftToGrow < 0,
    sales_missing_cost_price: t.salesWithoutCost > 0,
  });
  return [header, "", ...lines, ...(advice ? ["", `💡 ${advice}`] : [])].join("\n");
}

/** A month or year as a list, with the comparison against the previous period. */
export async function periodRecap(r: Report, who: { businessName: string; language: string }) {
  const p = r.period;
  const header = `📅 ${p.label}${p.isCurrent ? " (so far)" : ""} — ${who.businessName}`;
  if (r.entries.length === 0) return `${header}\n\nNothing recorded yet.`;
  const { lines, t, sold, running } = bookLines(r.entries, { maxItems: 6 });

  const vs = (prev: number, now: number) => {
    const c = change(prev, now);
    return c === null ? "—" : `${c >= 0 ? "▲ +" : "▼ "}${Math.abs(c)}%`;
  };
  const compare =
    r.prev.sales === 0 && r.prev.profit === 0
      ? []
      : [
          "",
          `VS ${p.prevLabel.toUpperCase()}`,
          `• Sales ${vs(r.prev.sales, t.sales)}`,
          `• Profit ${vs(r.prev.profit, t.profit)}`,
        ];
  const best = r.bestBucket
    ? [
        `⭐ Best ${p.granularity === "day" ? `day — ${ordinal(Number(r.bestBucket.day))}` : `month — ${r.bestBucket.day}`} (${formatNaira(r.bestBucket.profit)} profit)`,
      ]
    : [];

  const advice = await tip(who.language, {
    period: p.label,
    sales: t.sales,
    profit: t.profit,
    sales_change_pct: change(r.prev.sales, t.sales),
    profit_change_pct: change(r.prev.profit, t.profit),
    best_seller: sold[0]?.label,
    biggest_running_cost: running[0]?.label,
    warning_took_more_than_profit: t.personal > 0 && t.leftToGrow < 0,
  });

  return [header, "", ...lines, ...compare, ...(best.length ? ["", ...best] : []), ...(advice ? ["", `💡 ${advice}`] : [])].join("\n");
}

function ordinal(n: number) {
  const s = ["th", "st", "nd", "rd"];
  const v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
