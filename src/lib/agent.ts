import { buildFacts } from "@/lib/insights";
import { complete, LANGUAGE_NAMES } from "@/lib/llm";
import type { EntryRow } from "@/lib/money";

type Books = { businessName: string; language: string; entries: EntryRow[] };

/** Answer a question about the trader's own books. Numbers come from code, never the AI. */
export async function answerQuestion(books: Books, question: string): Promise<string> {
  if (books.entries.length === 0) {
    return "You haven't recorded anything yet. Add a sale or expense first, then ask me again.";
  }
  const facts = buildFacts(books.entries);
  const system = `You are the friendly assistant inside TraderBook, helping "${books.businessName}", a small Nigerian trader, understand their own books.
Answer the trader's question using ONLY the FACTS JSON below. All totals are already calculated: copy numbers exactly as written and never add, subtract or calculate anything yourself.
"Profit" means real_profit (sales minus cost of goods sold minus running costs). Buying stock is not a loss by itself. Personal spending (money_taken_for_personal_use) is not a business cost; mention it separately if relevant. If some sales have no cost price yet, mention that the profit may be too high.
If the facts don't contain the answer, say so plainly and suggest what they could record. Data only covers the last 30 days.
Reply in ${LANGUAGE_NAMES[books.language] ?? "simple English"}, unless the trader writes in another language; then reply in theirs. Keep it to 1-3 short sentences, warm and simple, no accounting jargon, no markdown.

FACTS:
${JSON.stringify(facts)}`;
  const answer = await complete(system, question);
  return answer || "Sorry, I couldn't work that out. Try asking another way.";
}

/** Short end-of-day recap. */
export async function writeSummary(books: Books): Promise<string> {
  const facts = buildFacts(books.entries);
  const today = facts.periods[0];
  if (today.number_of_sales + today.number_of_expenses === 0) {
    return "Nothing recorded today yet. Tell me what you sold or spent and I'll keep your books.";
  }
  const system = `You write a short end-of-day recap for "${books.businessName}", a small Nigerian trader.
Use ONLY the FACTS JSON. Numbers are already calculated: copy them exactly, never calculate anything yourself.
Write 2-3 short, warm sentences in ${LANGUAGE_NAMES[books.language] ?? "simple English"}:
1) today's sales and real profit (or loss), i.e. after cost of goods and running costs (mention if some sales have no cost price yet),
2) one useful observation from this week (e.g. best-selling item or biggest expense),
3) optionally one gentle, practical tip. If took_more_than_profit_warning is true for today or this week, the tip MUST gently warn that they took more for themselves than the business made, so it is coming from their capital.
No markdown, no greeting line, no accounting jargon.

FACTS:
${JSON.stringify(facts)}`;
  return complete(system, "Write today's recap.");
}

/** Plain-language recap of a month or a year. All figures come from reportFacts (calculated in code). */
export async function writePeriodRecap(
  who: { businessName: string; language: string },
  facts: Record<string, unknown>,
): Promise<string> {
  const system = `You write a short month or year recap for "${who.businessName}", a small Nigerian trader.
Use ONLY the FACTS JSON. Numbers are already calculated: copy them exactly, never calculate anything yourself.
Write 3-4 short, warm sentences in ${LANGUAGE_NAMES[who.language] ?? "simple English"}:
1) sales and real profit (or loss) for the period, and how they compare with the previous period (use the given % changes; if there is no earlier data, say this is the first one),
2) the best seller and the biggest running cost,
3) one practical tip for the next month or year. If took_more_than_profit_warning is true, the tip must gently warn they took more for themselves than the business made.
If period_still_running is true, say "so far". No markdown, no greeting line, no accounting jargon.

FACTS:
${JSON.stringify(facts)}`;
  return complete(system, "Write the recap.");
}
