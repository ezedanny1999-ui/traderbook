"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { lagosDate, normItem, saveWithCosts, type EntryInput, type PriceUpdate } from "@/lib/costs";

const LANGUAGES = ["en", "pcm", "ig", "yo", "ha"];

export async function saveProfile(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const businessName = String(formData.get("business_name") ?? "").trim();
  const language = String(formData.get("preferred_language") ?? "en");
  if (!businessName) redirect("/onboarding?error=name");

  const { error } = await supabase.from("profiles").upsert({
    id: user.id,
    business_name: businessName.slice(0, 80),
    preferred_language: LANGUAGES.includes(language) ? language : "en",
  });
  if (error) {
    console.error("saveProfile failed", error);
    redirect(
      `/onboarding?error=save&detail=${encodeURIComponent(error.message)}`,
    );
  }

  redirect("/home");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export type NewEntry = EntryInput;

export async function saveEntries(
  entries: NewEntry[],
  priceUpdates: PriceUpdate[],
  rawInput: string | null,
  source: "voice" | "text" | "manual",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  const clean = (v: unknown, max = 80) =>
    typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
  const num = (v: unknown) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) : null);

  const rows: EntryInput[] = (Array.isArray(entries) ? entries : [])
    .slice(0, 20)
    .filter((e) => (e.type === "sale" || e.type === "expense") && num(e.amount_naira))
    .map((e) => ({
      type: e.type,
      amount_naira: Number(e.amount_naira),
      item: clean(e.item),
      quantity: num(e.quantity),
      unit: clean(e.unit, 30),
      category: e.type === "expense" ? (clean(e.category, 30) ?? "other") : null,
      note: clean(e.note, 120),
      unit_cost_naira: e.type === "sale" ? num(e.unit_cost_naira) : null,
    }));
  const prices: PriceUpdate[] = (Array.isArray(priceUpdates) ? priceUpdates : [])
    .slice(0, 20)
    .filter((p) => clean(p.item) && num(p.unit_cost_naira))
    .map((p) => ({ item: clean(p.item)!, unit: clean(p.unit, 30), unit_cost_naira: Number(p.unit_cost_naira) }));

  if (rows.length === 0 && prices.length === 0) {
    return { ok: false, error: "Every entry needs an amount above ₦0." };
  }

  try {
    await saveWithCosts(
      supabase,
      user.id,
      rows,
      prices,
      ["voice", "text", "manual"].includes(source) ? source : "text",
      clean(rawInput, 1000),
    );
  } catch (error) {
    console.error("saveEntries failed", error);
    return { ok: false, error: "Couldn't save. Please try again." };
  }
  revalidatePath("/home");
  revalidatePath("/ledger");
  revalidatePath("/insights");
  revalidatePath("/prices");
  return { ok: true };
}

/** Morning price check: "prices are the same as before". */
export async function markPricesChecked() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  await supabase.from("profiles").update({ prices_checked_on: lagosDate() }).eq("id", user.id);
  revalidatePath("/home");
}

/** Set today's cost price for one item (from the prices page). */
export async function setItemCost(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");

  const item = normItem(String(formData.get("item") ?? "").slice(0, 80));
  const unit = normItem(String(formData.get("unit") ?? "").slice(0, 30));
  const naira = Number(String(formData.get("cost") ?? "").replace(/[^\d.]/g, ""));
  if (item && naira > 0) {
    await supabase.from("item_costs").insert({
      user_id: user.id,
      item,
      unit,
      unit_cost_kobo: Math.round(naira * 100),
      source: "manual",
    });
    await supabase.from("profiles").update({ prices_checked_on: lagosDate() }).eq("id", user.id);
  }
  revalidatePath("/prices");
  revalidatePath("/home");
  redirect("/prices?saved=1");
}

/** Forget an item's cost price history. */
export async function removeItemCost(formData: FormData) {
  const supabase = await createClient();
  const item = normItem(String(formData.get("item") ?? ""));
  if (item) await supabase.from("item_costs").delete().eq("item", item);
  revalidatePath("/prices");
  redirect("/prices");
}

export async function deleteEntry(formData: FormData) {
  const id = String(formData.get("id") ?? "");
  const back = String(formData.get("back") ?? "/ledger");
  const supabase = await createClient();
  // RLS guarantees users can only delete their own rows.
  await supabase.from("entries").delete().eq("id", id);
  revalidatePath("/home");
  revalidatePath("/ledger");
  redirect(back.startsWith("/") ? back : "/ledger");
}

/** Create a short one-time code the trader sends to the Telegram bot to link their chat. */
export async function createTelegramLinkCode(): Promise<{ code: string } | { error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { error: "Please sign in again." };

  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(6));
  const code = Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
  const expires = new Date(Date.now() + 30 * 60 * 1000).toISOString();

  const { error } = await supabase
    .from("profiles")
    .update({ link_code: code, link_code_expires_at: expires })
    .eq("id", user.id);
  if (error) {
    console.error("createTelegramLinkCode failed", error);
    return { error: "Couldn't create a code. Please try again." };
  }
  return { code };
}

/** Business name and language, from the settings page. */
export async function updateSettings(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const businessName = String(formData.get("business_name") ?? "").trim().slice(0, 80);
  const language = String(formData.get("preferred_language") ?? "en");
  if (businessName) {
    await supabase
      .from("profiles")
      .update({
        business_name: businessName,
        preferred_language: LANGUAGES.includes(language) ? language : "en",
      })
      .eq("id", user.id);
  }
  revalidatePath("/", "layout");
  redirect("/settings?done=saved");
}

/** Fill the account with a realistic past week (for demos and judges). */
export async function loadSampleWeek() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  const { sampleWeek } = await import("@/lib/sample");
  const { costs, entries } = sampleWeek();
  const a = await supabase.from("item_costs").insert(costs.map((c) => ({ ...c, user_id: user.id })));
  const b = await supabase.from("entries").insert(entries.map((e) => ({ ...e, user_id: user.id })));
  if (a.error || b.error) {
    console.error("loadSampleWeek failed", a.error ?? b.error);
    redirect("/settings?done=error");
  }
  revalidatePath("/", "layout");
  redirect("/settings?done=sample");
}

/** Delete every entry and cost price in this account. Requires ticking the confirm box. */
export async function clearMyData(formData: FormData) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (formData.get("confirm") !== "yes") redirect("/settings?done=confirm");
  await supabase.from("entries").delete().eq("user_id", user.id);
  await supabase.from("item_costs").delete().eq("user_id", user.id);
  await supabase.from("profiles").update({ prices_checked_on: null }).eq("id", user.id);
  revalidatePath("/", "layout");
  redirect("/settings?done=cleared");
}
