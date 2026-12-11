import { NextResponse } from "next/server";
import { checkBotAuth } from "@/lib/bot";
import { createAdminClient } from "@/lib/supabase/admin";

/** All linked Telegram chats, for the n8n daily-summary loop. */
export async function GET(request: Request) {
  const denied = checkBotAuth(request);
  if (denied) return denied;
  const { data, error } = await createAdminClient()
    .from("profiles")
    .select("telegram_chat_id")
    .not("telegram_chat_id", "is", null);
  if (error) {
    console.error("bot users failed", error);
    return NextResponse.json({ error: "Database error", detail: error.message, code: error.code }, { status: 500 });
  }
  return NextResponse.json({ chats: (data ?? []).map((p) => ({ chat_id: p.telegram_chat_id })) });
}
