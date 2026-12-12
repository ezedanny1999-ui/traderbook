import { NextResponse } from "next/server";
import { writeSummary } from "@/lib/agent";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";
import { resolvePeriod } from "@/lib/periods";
import { periodRecap } from "@/lib/recap";
import { buildReport, fetchEntriesBetween } from "@/lib/reports";

/**
 * Recap for one chat. Body: { chat_id, period? }.
 * No period → today's recap (8pm schedule). period "last-month" or "last-year" → that period's summary
 * (1st-of-month schedule). Returns { reply } with an empty reply when there is nothing to report.
 */
export async function POST(request: Request) {
  const denied = checkBotAuth(request);
  if (denied) return denied;
  const body = await request.json().catch(() => null);
  const chatId = String(body?.chat_id ?? "");
  if (!chatId) return NextResponse.json({ error: "chat_id is required" }, { status: 400 });

  const books = await loadBooksForChat(chatId);
  if (!books) return NextResponse.json({ reply: NOT_LINKED_REPLY, linked: false });

  try {
    if (body?.period === "last-month" || body?.period === "last-year") {
      const period = resolvePeriod(body.period);
      const [entries, prev] = await Promise.all([
        fetchEntriesBetween(books.db, period.start, period.end, books.userId),
        fetchEntriesBetween(books.db, period.prevStart, period.prevEnd, books.userId),
      ]);
      if (entries.length === 0) return NextResponse.json({ reply: "" });
      const report = buildReport(period, entries, prev);
      const reply = `${await periodRecap(report, books)}\n\n📄 Full statement: traderbook-swart.vercel.app/reports`;
      return NextResponse.json({ reply });
    }
    return NextResponse.json({ reply: await writeSummary(books) });
  } catch (err) {
    console.error("bot summary failed", err);
    return NextResponse.json({ error: "AI unavailable" }, { status: 503 });
  }
}
