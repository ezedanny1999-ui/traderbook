import { NextResponse } from "next/server";
import { writePeriodRecap, writeSummary } from "@/lib/agent";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";
import { formatNaira } from "@/lib/money";
import { resolvePeriod } from "@/lib/periods";
import { buildReport, fetchEntriesBetween, reportFacts } from "@/lib/reports";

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
      const recap = await writePeriodRecap(books, reportFacts(report, books.businessName));
      const t = report.totals;
      const reply = [
        `📅 ${period.label} at ${books.businessName}`,
        "",
        recap,
        "",
        `Sales: ${formatNaira(t.sales)}`,
        `${t.profit < 0 ? "Loss" : "Real profit"}: ${formatNaira(Math.abs(t.profit))}`,
        t.personal ? `Taken for yourself: ${formatNaira(t.personal)}` : null,
        "",
        "Full statement: traderbook-swart.vercel.app/reports",
      ]
        .filter((l) => l !== null)
        .join("\n");
      return NextResponse.json({ reply });
    }
    return NextResponse.json({ reply: `🌙 Today at ${books.businessName}\n\n${await writeSummary(books)}` });
  } catch (err) {
    console.error("bot summary failed", err);
    return NextResponse.json({ error: "AI unavailable" }, { status: 503 });
  }
}
