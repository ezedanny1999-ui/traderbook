import "server-only";
import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { startOfLagosDay, type EntryRow } from "@/lib/money";
import { createAdminClient } from "@/lib/supabase/admin";

/** Check the `Authorization: Bearer <BOT_SECRET>` header sent by n8n. */
export function checkBotAuth(request: Request): NextResponse | null {
  const secret = process.env.BOT_SECRET;
  if (!secret) {
    return NextResponse.json({ error: "BOT_SECRET is not configured" }, { status: 503 });
  }
  if (!process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return NextResponse.json({ error: "SUPABASE_SERVICE_ROLE_KEY is not configured" }, { status: 503 });
  }
  const header = request.headers.get("authorization") ?? "";
  const given = Buffer.from(header.replace(/^Bearer\s+/i, ""));
  const expected = Buffer.from(secret);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}

const COLUMNS = "id, type, amount_kobo, cost_kobo, item, quantity, unit, category, note, occurred_at";

/** Find the TraderBook user linked to a Telegram chat, with their last 30 days of entries. */
export async function loadBooksForChat(chatId: string) {
  const db = createAdminClient();
  const { data: profile } = await db
    .from("profiles")
    .select("id, business_name, preferred_language")
    .eq("telegram_chat_id", chatId)
    .maybeSingle();
  if (!profile) return null;

  const { data: entries } = await db
    .from("entries")
    .select(COLUMNS)
    .eq("user_id", profile.id)
    .gte("occurred_at", startOfLagosDay(29).toISOString())
    .order("occurred_at", { ascending: false })
    .limit(2000);

  return {
    db,
    userId: profile.id as string,
    businessName: (profile.business_name as string) ?? "",
    language: (profile.preferred_language as string) ?? "en",
    entries: (entries ?? []) as EntryRow[],
  };
}

export const NOT_LINKED_REPLY =
  "This Telegram isn't connected to TraderBook yet. Open the app, go to Insights → Connect Telegram, and send me the code you see there.";
