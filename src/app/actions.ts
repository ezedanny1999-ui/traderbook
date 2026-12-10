"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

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

export type NewEntry = {
  type: "sale" | "expense";
  amount_naira: number;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
};

function clean(v: unknown, max = 80): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, max) : null;
}

export async function saveEntries(
  entries: NewEntry[],
  rawInput: string | null,
  source: "voice" | "text" | "manual",
): Promise<{ ok: true } | { ok: false; error: string }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { ok: false, error: "Please sign in again." };

  const rows = (Array.isArray(entries) ? entries : [])
    .slice(0, 20)
    .filter(
      (e) =>
        (e.type === "sale" || e.type === "expense") &&
        Number.isFinite(Number(e.amount_naira)) &&
        Number(e.amount_naira) > 0,
    )
    .map((e) => ({
      user_id: user.id,
      type: e.type,
      amount_kobo: Math.round(Number(e.amount_naira) * 100),
      item: clean(e.item),
      quantity:
        e.quantity && Number(e.quantity) > 0 ? Number(e.quantity) : null,
      unit: clean(e.unit, 30),
      category: e.type === "expense" ? clean(e.category, 30) ?? "other" : null,
      note: clean(e.note, 120),
      source: ["voice", "text", "manual"].includes(source) ? source : "text",
      raw_input: clean(rawInput, 1000),
    }));

  if (rows.length === 0) {
    return { ok: false, error: "Every entry needs an amount above ₦0." };
  }

  const { error } = await supabase.from("entries").insert(rows);
  if (error) {
    console.error("saveEntries failed", error);
    return { ok: false, error: "Couldn't save. Please try again." };
  }
  revalidatePath("/home");
  revalidatePath("/ledger");
  return { ok: true };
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
