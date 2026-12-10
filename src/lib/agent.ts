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
1) what came in and went out today and the profit (or loss) for today,
2) one useful observation from this week (e.g. best-selling item or biggest expense),
3) optionally one gentle, practical tip.
No markdown, no greeting line, no accounting jargon.

FACTS:
${JSON.stringify(facts)}`;
  return complete(system, "Write today's recap.");
}
