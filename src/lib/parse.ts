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

export type PriceUpdate = { item: string; unit: string | null; unit_cost_naira: number };

/** A fix to an entry that was just saved, e.g. "turkey not toki". `ref` is its number in the RECENTLY SAVED list. */
export type Correction = {
  ref: number;
  delete: boolean;
  type: "sale" | "expense" | null;
  amount_naira: number | null;
  item: string | null;
  quantity: number | null;
  unit: string | null;
  category: string | null;
};

export type ParseResult = {
  entries: ParsedEntry[];
  price_updates: PriceUpdate[];
  corrections: Correction[];
  needs_clarification: string | null;
};

/** What the parser may know about the trader beyond the message itself. */
export type ParseContext = {
  /** Entries saved in the last few minutes, which the trader may correct. */
  recent?: { type: string; amount_naira: number; item: string | null; quantity: number | null; unit: string | null; category: string | null }[];
  /** Products this trader has sold or bought before, to catch voice mishearings. */
  knownItems?: string[];
};

export const EXPENSE_CATEGORIES = [
  "stock",
  "transport",
  "fuel",
  "rent",
  "staff",
  "electricity",
  "personal",
  "other",
] as const;

const SYSTEM_PROMPT = `You are the bookkeeping assistant inside TraderBook, an app for small Nigerian traders (frozen food sellers, market women, kiosk owners).
The user tells you, in Nigerian English or Pidgin (sometimes mixed with Igbo, Yoruba or Hausa words), what money came in or went out. Extract every sale and expense by calling the record_entries tool.

Rules:
- "sell", "sold", "customer pay me", "I collect" = sale (money in).
- "pay", "buy", "bought", "spend", "dash", "give ... for", "I use X take do Y", "I use X for Y", "X go for Y", "e cost me X" = expense (money out). Buying goods to resell is an expense with category "stock".
- Amounts are in Naira. "k" or "K" means thousand: 45k = 45000, 2.5k = 2500, 5K = 5000, "five K" = 5000, "5 thousand" = 5000. Never read "5k" as 500. Voice transcripts may write amounts oddly ("5 K", "5,000", "five thousand naira"): all mean 5000. "m" or "million" = 1,000,000. Understand words ("fifteen thousand", "two hundred naira", "15 thousand").
- If a price is given per unit ("6 carton at 7,500 each"), amount_naira is the TOTAL (45000) and quantity is 6. You may multiply only in that case.
- One message can contain several entries. Return each separately.
- item: the goods sold or bought, lowercase singular-ish (e.g. "chicken", "turkey", "fish"). null if none.
- category: only for expenses, one of: ${EXPENSE_CATEGORIES.join(", ")}. null for sales.
- "personal" = money the trader spends on their own life, not on the business: food or snacks they eat themselves, family, children's school fees, church/offering, their own phone airtime, clothes, hospital. Business costs (goods to sell, transport for goods, shop rent, fuel for the shop generator, paying a helper) are NOT personal. If unsure, choose the business category.
- note: short extra detail worth keeping (e.g. customer name), else null.
- If something sounds like a sale or expense but the amount is missing or unclear, do NOT guess: leave that entry out and set needs_clarification to one short, friendly question in the same language style the user used.
- If the message is not about money (greetings, chit-chat), return no entries and needs_clarification null.
- Price updates: if the trader says what ONE unit of an item now costs THEM to buy, without saying they bought it (e.g. "chicken don go 7,500 per carton", "cost price of turkey na 16k", "fish now 4k per kilo"), put it in price_updates with the cost of ONE unit. Do not create an expense for it. Buying goods ("I buy 10 carton chicken 70k") is an expense with category "stock", not a price update.
- Voice transcripts can mishear product names. If a word is not a real product but sounds like one the trader sells (see KNOWN ITEMS) or a common Nigerian market product, use the real name: "toki", "talking", "turkish" → turkey; "chiken" → chicken; "tittus", "titos" → titus; "gizad" → gizzard. Never keep a nonsense product name.
- Buying goods to resell (category "stock") without saying how many: save the expense, and set needs_clarification to ask how many and of what unit, e.g. "How many cartons of turkey was that?" (this lets TraderBook learn the cost price). Do not ask this for running costs.
- CORRECTIONS: if a RECENTLY SAVED list is given and the trader is fixing it ("turkey not toki", "water not stock", "it was 18k not 15k", "remove the beer", "the chicken was 3 cartons", or a reply to "how many cartons?"), return corrections that point at the item numbers in that list, with only the fields that change (others null), or delete:true to remove one. Do NOT also return those as new entries. A corrected product name goes in item; a drink, water or food bought to resell is category "stock".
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
      price_updates: {
        type: "array",
        items: {
          type: "object",
          properties: {
            item: { type: "string" },
            unit: { type: ["string", "null"] },
            unit_cost_naira: { type: "number", description: "Cost of ONE unit in Naira" },
          },
          required: ["item", "unit", "unit_cost_naira"],
        },
      },
      corrections: {
        type: "array",
        items: {
          type: "object",
          properties: {
            ref: { type: "number", description: "Number of the entry in the RECENTLY SAVED list" },
            delete: { type: "boolean" },
            type: { type: ["string", "null"], enum: ["sale", "expense", null] },
            amount_naira: { type: ["number", "null"] },
            item: { type: ["string", "null"] },
            quantity: { type: ["number", "null"] },
            unit: { type: ["string", "null"] },
            category: { type: ["string", "null"] },
          },
          required: ["ref", "delete", "type", "amount_naira", "item", "quantity", "unit", "category"],
        },
      },
      needs_clarification: { type: ["string", "null"] },
    },
    required: ["entries", "price_updates", "corrections", "needs_clarification"],
  },
};

export class ParseUnavailableError extends Error {}

/**
 * Turn a trader's message into entries.
 * Uses Groq (free tier) when GROQ_API_KEY is set, otherwise Anthropic Claude.
 */
export type FollowUp = {
  /** The trader's earlier message. */
  previous: string;
  /** The question TraderBook asked about it. */
  question: string;
  /** Entries from the earlier message that are already saved (human labels). */
  alreadySaved: string[];
};

/** Wrap a reply to our clarification question with the earlier context. */
function withContext(text: string, followUp?: FollowUp | null, context?: ParseContext | null): string {
  const parts: string[] = [];
  if (context?.knownItems?.length) {
    parts.push(`KNOWN ITEMS this trader sells or buys: ${context.knownItems.slice(0, 40).join(", ")}.`);
  }
  if (context?.recent?.length) {
    parts.push(
      "RECENTLY SAVED (the trader may be correcting these):",
      ...context.recent.map(
        (e, i) =>
          `[${i + 1}] ${e.type} ₦${e.amount_naira} item=${e.item ?? "none"} quantity=${e.quantity ?? "none"} unit=${e.unit ?? "none"} category=${e.category ?? "none"}`,
      ),
    );
  }
  const body = followUp ? followUpText(text, followUp) : `The trader says: "${text}"`;
  return parts.length ? `${parts.join("\n")}\n\n${body}` : followUp ? body : text;
}

function followUpText(text: string, followUp: FollowUp): string {
  return [
    `Earlier the trader said: "${followUp.previous}"`,
    followUp.alreadySaved.length
      ? `These entries from that earlier message are ALREADY SAVED. Do NOT return them again: ${followUp.alreadySaved.join("; ")}.`
      : "Nothing from that earlier message was saved yet.",
    `TraderBook then asked: "${followUp.question}"`,
    `The trader now replies: "${text}"`,
    "Use the reply to complete what was missing. A price for something not yet saved becomes a new entry. A detail of something ALREADY SAVED (e.g. how many cartons it was) becomes a correction of that RECENTLY SAVED entry.",
    "If the reply is clearly about something new and unrelated, just treat it as a new message.",
  ].join("\n");
}

export async function parseEntries(
  rawText: string,
  followUp?: FollowUp | null,
  context?: ParseContext | null,
): Promise<ParseResult> {
  const text = withContext(rawText, followUp, context);
  if (process.env.GROQ_API_KEY) return parseWithGroq(text, process.env.GROQ_API_KEY);
  if (process.env.ANTHROPIC_API_KEY) return parseWithClaude(text, process.env.ANTHROPIC_API_KEY);
  throw new ParseUnavailableError("No AI key set (GROQ_API_KEY or ANTHROPIC_API_KEY)");
}

const JSON_INSTRUCTIONS = `

Reply with ONLY a JSON object, no other text, in exactly this shape:
{"entries":[{"type":"sale"|"expense","amount_naira":number,"item":string|null,"quantity":number|null,"unit":string|null,"category":string|null,"note":string|null}],"price_updates":[{"item":string,"unit":string|null,"unit_cost_naira":number}],"corrections":[{"ref":number,"delete":boolean,"type":"sale"|"expense"|null,"amount_naira":number|null,"item":string|null,"quantity":number|null,"unit":string|null,"category":string|null}],"needs_clarification":string|null}`;

async function parseWithGroq(text: string, apiKey: string): Promise<ParseResult> {
  const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.GROQ_MODEL || "openai/gpt-oss-120b",
      temperature: 0,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: SYSTEM_PROMPT + JSON_INSTRUCTIONS },
        { role: "user", content: text },
      ],
    }),
  });
  if (!res.ok) {
    throw new Error(`Groq error ${res.status}: ${(await res.text()).slice(0, 300)}`);
  }
  const data = await res.json();
  const content: string = data?.choices?.[0]?.message?.content ?? "";
  const match = content.match(/\{[\s\S]*\}/);
  if (!match) throw new Error("Model did not return JSON");
  return sanitize(JSON.parse(match[0]) as ParseResult);
}

async function parseWithClaude(text: string, apiKey: string): Promise<ParseResult> {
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
  const price_updates = (Array.isArray(raw?.price_updates) ? raw.price_updates : [])
    .filter(
      (p) =>
        typeof p?.item === "string" &&
        p.item.trim() &&
        typeof p.unit_cost_naira === "number" &&
        Number.isFinite(p.unit_cost_naira) &&
        p.unit_cost_naira > 0 &&
        p.unit_cost_naira < 1_000_000_000,
    )
    .slice(0, 20)
    .map((p) => ({ item: p.item.trim().toLowerCase(), unit: str(p.unit), unit_cost_naira: p.unit_cost_naira }));
  const corrections = (Array.isArray(raw?.corrections) ? raw.corrections : [])
    .filter((c) => Number.isInteger(Number(c?.ref)) && Number(c.ref) >= 1 && Number(c.ref) <= 20)
    .slice(0, 20)
    .map((c) => ({
      ref: Number(c.ref),
      delete: c.delete === true,
      type: c.type === "sale" || c.type === "expense" ? c.type : null,
      amount_naira:
        typeof c.amount_naira === "number" && c.amount_naira > 0 && c.amount_naira < 1_000_000_000 ? c.amount_naira : null,
      item: str(c.item)?.toLowerCase() ?? null,
      quantity: typeof c.quantity === "number" && c.quantity > 0 ? c.quantity : null,
      unit: str(c.unit),
      category:
        c.category && (EXPENSE_CATEGORIES as readonly string[]).includes(c.category) ? c.category : null,
    }));
  return {
    entries,
    price_updates,
    corrections,
    needs_clarification: str(raw?.needs_clarification),
  };
}

function str(v: unknown): string | null {
  return typeof v === "string" && v.trim() ? v.trim().slice(0, 120) : null;
}
