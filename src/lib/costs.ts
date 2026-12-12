import type { SupabaseClient } from "@supabase/supabase-js";

export type CostInfo = { unit: string | null; unit_cost_kobo: number; updated_at: string };
export type CostMap = Record<string, CostInfo>;

export type EntryInput = {
  type: "sale" | "expense";
  amount_naira: number;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
  /** For a sale whose cost we don't know yet: what ONE unit cost the trader. */
  unit_cost_naira?: number | null;
};

export type PriceUpdate = { item: string; unit: string | null; unit_cost_naira: number };

/** "Chicken " → "chicken". Items are matched case-insensitively. */
export function normItem(s: string | null | undefined): string | null {
  const v = (s ?? "").toLowerCase().replace(/\s+/g, " ").trim();
  return v || null;
}

/** "cartons" and "carton" are the same unit. */
function normUnit(s: string | null | undefined): string | null {
  const v = normItem(s);
  if (!v) return null;
  return v.length > 3 && v.endsWith("s") && !v.endsWith("ss") ? v.slice(0, -1) : v;
}

function unitsMatch(a: string | null, b: string | null) {
  const x = normUnit(a);
  const y = normUnit(b);
  return !x || !y || x === y;
}

/** Current cost per item = the latest price recorded for it. */
export async function loadCosts(db: SupabaseClient, userId: string): Promise<CostMap> {
  const { data } = await db
    .from("item_costs")
    .select("item, unit, unit_cost_kobo, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1000);
  const map: CostMap = {};
  for (const r of data ?? []) {
    if (!map[r.item]) {
      map[r.item] = { unit: r.unit, unit_cost_kobo: Number(r.unit_cost_kobo), updated_at: r.created_at };
    }
  }
  return map;
}

/** Cost of the goods in a sale, or null if we can't tell. */
export function saleCost(e: EntryInput, costs: CostMap): number | null {
  if (e.type !== "sale") return null;
  const item = normItem(e.item);
  const qty = e.quantity && e.quantity > 0 ? e.quantity : null;
  if (!item || !qty) return null;
  if (e.unit_cost_naira && e.unit_cost_naira > 0) return Math.round(qty * e.unit_cost_naira * 100);
  const c = costs[item];
  if (!c || !unitsMatch(c.unit, e.unit)) return null;
  return Math.round(qty * c.unit_cost_kobo);
}

/**
 * Work out what to save: entry rows (with cost of goods on sales) and cost prices learned from
 * stock purchases ("I buy 10 carton chicken 70k" → chicken costs ₦7,000 per carton),
 * from costs the trader typed on the confirm sheet, and from direct price updates.
 * Purchases in the same message are applied before sales.
 */
export function planSave(entries: EntryInput[], priceUpdates: PriceUpdate[], costs: CostMap) {
  const working: CostMap = { ...costs };
  const newCosts: { item: string; unit: string | null; unit_cost_kobo: number; source: string }[] = [];
  const now = new Date().toISOString();

  const learn = (item: string, unit: string | null, kobo: number, source: string) => {
    if (!(kobo > 0)) return;
    working[item] = { unit, unit_cost_kobo: kobo, updated_at: now };
    newCosts.push({ item, unit, unit_cost_kobo: kobo, source });
  };

  for (const p of priceUpdates) {
    const item = normItem(p.item);
    if (item && p.unit_cost_naira > 0) learn(item, normUnit(p.unit), Math.round(p.unit_cost_naira * 100), "manual");
  }
  for (const e of entries) {
    const item = normItem(e.item);
    if (e.type === "expense" && e.category === "stock" && item && e.quantity && e.quantity > 0) {
      learn(item, normUnit(e.unit), Math.round((e.amount_naira * 100) / e.quantity), "purchase");
    }
    if (e.type === "sale" && item && e.unit_cost_naira && e.unit_cost_naira > 0) {
      learn(item, normUnit(e.unit), Math.round(e.unit_cost_naira * 100), "manual");
    }
  }

  const rows = entries.map((e) => ({
    ...e,
    item: normItem(e.item),
    amount_kobo: Math.round(e.amount_naira * 100),
    cost_kobo: saleCost({ ...e, unit_cost_naira: null }, working),
  }));
  return { rows, newCosts };
}

/** Save entries + learned costs for one user. Works with the RLS client or the admin client. */
export async function saveWithCosts(
  db: SupabaseClient,
  userId: string,
  entries: EntryInput[],
  priceUpdates: PriceUpdate[],
  source: "voice" | "text" | "manual" | "telegram",
  rawInput: string | null,
) {
  const costs = await loadCosts(db, userId);
  const { rows, newCosts } = planSave(entries, priceUpdates, costs);

  if (newCosts.length) {
    const { error } = await db.from("item_costs").insert(
      newCosts.map((c) => ({
        ...c,
        user_id: userId,
        source: source === "telegram" ? "telegram" : c.source,
      })),
    );
    if (error) throw error;
  }
  if (rows.length) {
    const { error } = await db.from("entries").insert(
      rows.map((r) => ({
        user_id: userId,
        type: r.type,
        amount_kobo: r.amount_kobo,
        cost_kobo: r.cost_kobo,
        item: r.item,
        quantity: r.quantity,
        unit: r.unit,
        category: r.type === "expense" ? (r.category ?? "other") : null,
        note: r.note,
        source,
        raw_input: rawInput?.slice(0, 1000) ?? null,
      })),
    );
    if (error) throw error;
  }
  return { rows, newCosts };
}

/** Lagos calendar date, e.g. "2026-12-10" (Lagos is UTC+1 all year). */
export function lagosDate(now = new Date()): string {
  return new Date(now.getTime() + 3600 * 1000).toISOString().slice(0, 10);
}

export type SavedEntry = {
  id: string;
  type: "sale" | "expense";
  amount_kobo: number;
  cost_kobo: number | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
  created_at: string;
};

/** The batch the trader saved most recently, if it was within the last `minutes`. */
export async function loadRecentBatch(db: SupabaseClient, userId: string, minutes = 30): Promise<SavedEntry[]> {
  const since = new Date(Date.now() - minutes * 60 * 1000).toISOString();
  const { data: last } = await db
    .from("entries")
    .select("created_at")
    .eq("user_id", userId)
    .gte("created_at", since)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return [];
  const { data } = await db
    .from("entries")
    .select("id, type, amount_kobo, cost_kobo, item, quantity, unit, category, note, created_at")
    .eq("user_id", userId)
    .eq("created_at", last.created_at)
    .order("amount_kobo", { ascending: false });
  return (data ?? []) as SavedEntry[];
}

/** Products this trader has priced or sold/bought recently, to help catch voice mishearings. */
export async function loadKnownItems(db: SupabaseClient, userId: string): Promise<string[]> {
  const [{ data: costs }, { data: recent }] = await Promise.all([
    db.from("item_costs").select("item").eq("user_id", userId).limit(200),
    db.from("entries").select("item").eq("user_id", userId).not("item", "is", null).order("created_at", { ascending: false }).limit(200),
  ]);
  const names = new Set<string>();
  for (const r of [...(costs ?? []), ...(recent ?? [])]) {
    const n = normItem(r.item as string);
    if (n) names.add(n);
  }
  return [...names].slice(0, 40);
}

export type CorrectionInput = {
  ref: number;
  delete: boolean;
  type: "sale" | "expense" | null;
  amount_naira: number | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
};

/**
 * Apply fixes to just-saved entries ("turkey not toki", "it was 18k", "remove the beer").
 * Sales get their cost of goods recalculated; stock purchases with a quantity teach the cost price.
 * Returns one human line per change.
 */
export async function applyCorrections(
  db: SupabaseClient,
  userId: string,
  recent: SavedEntry[],
  corrections: CorrectionInput[],
): Promise<string[]> {
  if (!recent.length || !corrections.length) return [];
  const costs = await loadCosts(db, userId);
  const changes: string[] = [];
  const label = (e: { item: string | null; category: string | null; type: string }) =>
    e.item || e.category || e.type;
  const naira = (kobo: number) => `₦${(kobo / 100).toLocaleString("en-NG")}`;

  for (const c of corrections) {
    const before = recent[c.ref - 1];
    if (!before) continue;
    if (c.delete) {
      await db.from("entries").delete().eq("id", before.id).eq("user_id", userId);
      changes.push(`Removed: ${label(before)} ${naira(before.amount_kobo)}`);
      continue;
    }
    const after = {
      type: c.type ?? before.type,
      amount_kobo: c.amount_naira ? Math.round(c.amount_naira * 100) : before.amount_kobo,
      item: c.item !== null ? normItem(c.item) : before.item,
      quantity: c.quantity ?? before.quantity,
      unit: c.unit ?? before.unit,
      category: c.category ?? before.category,
    };
    if (after.type === "sale") after.category = null;
    if (after.type === "expense" && !after.category) after.category = "other";

    let cost_kobo: number | null = null;
    if (after.type === "sale") {
      cost_kobo = saleCost(
        { type: "sale", amount_naira: after.amount_kobo / 100, item: after.item, quantity: after.quantity, unit: after.unit, category: null, note: null },
        costs,
      );
    }
    const { error } = await db
      .from("entries")
      .update({ ...after, cost_kobo })
      .eq("id", before.id)
      .eq("user_id", userId);
    if (error) throw error;

    // A stock purchase that now has an item and a quantity teaches the cost price.
    let learned: string | null = null;
    if (after.type === "expense" && after.category === "stock" && after.item && after.quantity && after.quantity > 0) {
      const unitCost = Math.round(after.amount_kobo / after.quantity);
      await db.from("item_costs").insert({
        user_id: userId,
        item: after.item,
        unit: after.unit ? after.unit.replace(/s$/, "") : null,
        unit_cost_kobo: unitCost,
        source: "purchase",
      });
      costs[after.item] = { unit: after.unit, unit_cost_kobo: unitCost, updated_at: new Date().toISOString() };
      learned = `${cap(after.item)}: cost price ${naira(unitCost)}${after.unit ? ` per ${after.unit.replace(/s$/, "")}` : ""}`;
    }

    const parts: string[] = [];
    if (before.item !== after.item || (before.category !== after.category && !after.item)) {
      parts.push(`${label(before)} → ${label(after)}`);
    }
    if (before.amount_kobo !== after.amount_kobo) parts.push(`${naira(before.amount_kobo)} → ${naira(after.amount_kobo)}`);
    if (before.quantity !== after.quantity && after.quantity) parts.push(`${after.quantity}${after.unit ? ` ${after.unit}` : ""}`);
    if (before.type !== after.type) parts.push(after.type === "sale" ? "now a sale" : "now an expense");
    if (before.category !== after.category && after.item) parts.push(`category ${after.category}`);
    if (parts.length) changes.push(`Fixed: ${parts.join(", ")}`);
    if (learned) changes.push(learned);
  }
  return changes;
}

function cap(s: string) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
