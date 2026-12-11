import { NextResponse } from "next/server";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";
import { lagosDate, loadCosts } from "@/lib/costs";
import { formatNaira } from "@/lib/money";

/**
 * Morning price check for one chat. Body: { chat_id }. Used by the n8n morning schedule.
 * Returns { reply, skip } — skip is true when there is nothing to ask (no prices yet, or already checked today).
 */
export async function POST(request: Request) {
  const denied = checkBotAuth(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const chatId = String(body?.chat_id ?? "");
  if (!chatId) return NextResponse.json({ error: "chat_id is required" }, { status: 400 });

  const books = await loadBooksForChat(chatId);
  if (!books) return NextResponse.json({ reply: NOT_LINKED_REPLY, linked: false, skip: true });

  const { data: profile } = await books.db
    .from("profiles")
    .select("prices_checked_on")
    .eq("id", books.userId)
    .maybeSingle();
  const costs = await loadCosts(books.db, books.userId);
  const items = Object.entries(costs).slice(0, 12);
  const today = lagosDate();
  const anyPriceSetToday = items.some(([, c]) => lagosDate(new Date(c.updated_at)) === today);
  if (items.length === 0 || anyPriceSetToday || profile?.prices_checked_on === today) {
    return NextResponse.json({ reply: "", skip: true });
  }

  const lines = items.map(
    ([item, c]) => `• ${item}: ${formatNaira(c.unit_cost_kobo)}${c.unit ? ` per ${c.unit}` : ""}`,
  );
  const reply = [
    `☀️ Good morning, ${books.businessName}!`,
    "Here are your cost prices from before:",
    ...lines,
    "",
    'Reply SAME if nothing changed, or tell me new prices, like "chicken 7,500 per carton".',
  ].join("\n");
  return NextResponse.json({ reply, skip: false });
}
