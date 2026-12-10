import { NextResponse } from "next/server";
import { writeSummary } from "@/lib/agent";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";

/** Daily recap for one chat. Body: { chat_id }. Used by the n8n 8pm schedule. */
export async function POST(request: Request) {
  const denied = checkBotAuth(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const chatId = String(body?.chat_id ?? "");
  if (!chatId) return NextResponse.json({ error: "chat_id is required" }, { status: 400 });

  const books = await loadBooksForChat(chatId);
  if (!books) return NextResponse.json({ reply: NOT_LINKED_REPLY, linked: false });
  try {
    return NextResponse.json({ reply: `🌙 Today at ${books.businessName}\n\n${await writeSummary(books)}` });
  } catch (err) {
    console.error("bot summary failed", err);
    return NextResponse.json({ error: "AI unavailable" }, { status: 503 });
  }
}
