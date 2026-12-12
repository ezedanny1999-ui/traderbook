import { buildFacts } from "@/lib/insights";
import { complete, LANGUAGE_NAMES } from "@/lib/llm";
import { dailyRecap } from "@/lib/recap";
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
Reply in ${LANGUAGE_NAMES[books.language] ?? "simple English"}, unless the trader writes in another language; then reply in theirs. Keep it very short: lead with the number. One short sentence, or a short list with one "• item — ₦amount" per line when the answer has several parts. No accounting jargon, no markdown headings or bold.

FACTS:
${JSON.stringify(facts)}`;
  const answer = await complete(system, question);
  return answer || "Sorry, I couldn't work that out. Try asking another way.";
}

/** End-of-day recap as a short list (see src/lib/recap.ts). */
export async function writeSummary(books: Books): Promise<string> {
  return dailyRecap(books);
}
