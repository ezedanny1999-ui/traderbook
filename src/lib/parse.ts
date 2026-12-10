import Anthropic from "@anthropic-ai/sdk";

export type ParsedEntry = {
  type: "sale" | "expense";
  amount_naira: number;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
  note: string | null;
};

export type ParseResult = {
  entries: ParsedEntry[];
  needs_clarification: string | null;
};

export const EXPENSE_CATEGORIES = [
  "stock",
  "transport",
  "fuel",
  "rent",
  "staff",
  "electricity",
  "food",
  "other",
] as const;

const SYSTEM_PROMPT = `You are the bookkeeping assistant inside TraderBook, an app for small Nigerian traders (frozen food sellers, market women, kiosk owners).
The user tells you, in Nigerian English or Pidgin (sometimes mixed with Igbo, Yoruba or Hausa words), what money came in or went out. Extract every sale and expense by calling the record_entries tool.

Rules:
- "sell", "sold", "customer pay me", "I collect" = sale (money in).
- "pay", "buy", "bought", "spend", "dash", "give ... for" = expense (money out). Buying goods to resell is an expense with category "stock".
- Amounts are in Naira. "k" means thousand (45k = 45000, 2.5k = 2500). "m" or "million" = 1,000,000. Understand words ("fifteen thousand", "two hundred naira", "15 thousand").
- If a price is given per unit ("6 carton at 7,500 each"), amount_naira is the TOTAL (45000) and quantity is 6. You may multiply only in that case.
- One message can contain several entries. Return each separately.
- item: the goods sold or bought, lowercase singular-ish (e.g. "chicken", "turkey", "fish"). null if none.
- category: only for expenses, one of: ${EXPENSE_CATEGORIES.join(", ")}. null for sales.
- note: short extra detail worth keeping (e.g. customer name), else null.
- If something sounds like a sale or expense but the amount is missing or unclear, do NOT guess: leave that entry out and set needs_clarification to one short, friendly question in the same language style the user used.
- If the message is not about money (greetings, chit-chat), return no entries and needs_clarification null.
- Never invent entries or amounts that the user did not say.`;

const TOOL: Anthropic.Tool = {
  name: "record_entries",
  description: "Record the sales and expenses found in the trader's message.",
  input_schema: {
    type: "object",
    properties: {
      entries: {
        type: "array",
        items: {
          type: "object",
          properties: {
            type: { type: "string", enum: ["sale", "expense"] },
            amount_naira: { type: "number", description: "Total amount in Naira" },
            item: { type: ["string", "null"] },
            quantity: { type: ["number", "null"] },
            unit: { type: ["string", "null"] },
            category: {
              type: ["string", "null"],
              enum: [...EXPENSE_CATEGORIES, null],
            },
            note: { type: ["string", "null"] },
          },
          required: ["type", "amount_naira", "item", "quantity", "unit", "category", "note"],
        },
      },
      needs_clarification: { type: ["string", "null"] },
    },
    required: ["entries", "needs_clarification"],
  },
};

export class ParseUnavailableError extends Error {}

export async function parseEntries(text: string): Promise<ParseResult> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) throw new ParseUnavailableError("ANTHROPIC_API_KEY is not set");

  const client = new Anthropic({ apiKey });
  const response = await client.messages.create({
    model: process.env.ANTHROPIC_MODEL || "claude-haiku-5-5",
    max_tokens: 1024,
    system: SYSTEM_PROMPT,
    tools: [TOOL],
    tool_choice: { type: "tool", name: TOOL.name },
    messages: [{ role: "user", content: text }],
  });

  const block = response.content.find((b) => b.type === "tool_use");
  if (!block || block.type !== "tool_use") {
    throw new Error("Model did not return entries");
  }
  return sanitize(block.input as ParseResult);
}

/** Defensive clean-up: never trust model output blindly. */
function sanitize(raw: ParseResult): ParseResult {
  const entries = (Array.isArray(raw?.entries) ? raw.entries : [])
    .filter(
      (e) =>
        (e?.type === "sale" || e?.type === "expense") &&
        typeof e.amount_naira === "number" &&
        Number.isFinite(e.amount_naira) &&
        e.amount_naira > 0 &&
        e.amount_naira < 1_000_000_000,
    )
    .slice(0, 20)
    .map((e) => ({
      type: e.type,
      amount_naira: Math.round(e.amount_naira * 100) / 100,
      item: str(e.item),
      quantity: typeof e.quantity === "number" && e.quantity > 0 ? e.quantity : null,
      unit: str(e.unit),
      category:
        e.type === "expense"
          ? (EXPENSE_CATEGORIES as readonly string[]).includes(e.category ?? "")
            ? e.category
            : "other"
          : null,
      note: str(e.note),
    }));
  return {
    entries,
    needs_clarification: str(raw?.needs_clarification),
  };
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null;
}
