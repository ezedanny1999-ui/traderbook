import { NextResponse } from "next/server";
import { answerQuestion, writeSummary } from "@/lib/agent";
import { periodRecap } from "@/lib/recap";
import { resolvePeriod } from "@/lib/periods";
import { buildReport, fetchEntriesBetween } from "@/lib/reports";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";
import { entryLabel, formatNaira, startOfLagosDay, totals } from "@/lib/money";
import { parseEntries, type FollowUp } from "@/lib/parse";
import { createAdminClient } from "@/lib/supabase/admin";
import { applyCorrections, lagosDate, loadKnownItems, loadRecentBatch, saveWithCosts } from "@/lib/costs";
import { transcribe } from "@/lib/transcribe";

/**
 * One endpoint for the whole Telegram conversation (called by n8n).
 * Body: JSON { chat_id, text } or multipart form { chat_id, audio (file), text? }.
 * Always answers 200 with { reply } so n8n can just send `reply` back to the chat.
 */
export async function POST(request: Request) {
  const denied = checkBotAuth(request);
  if (denied) return denied;

  let chatId = "";
  let text = "";
  let audio: Blob | null = null;
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      chatId = String(form.get("chat_id") ?? "");
      text = String(form.get("text") ?? "");
      const file = form.get("audio");
      if (file instanceof Blob && file.size > 0) audio = file;
    } else {
      const body = await request.json();
      chatId = String(body?.chat_id ?? "");
      text = String(body?.text ?? "");
    }
  } catch {
    return NextResponse.json({ error: "Bad request body" }, { status: 400 });
  }
  if (!chatId) return NextResponse.json({ error: "chat_id is required" }, { status: 400 });

  text = text.trim();

  // Linking: "/start ABC123" or just the 6-character code.
  const codeMatch = text.match(/^(?:\/start\s+)?([A-Z0-9]{6})$/i);
  const books = await loadBooksForChat(chatId);
  if (!books) {
    if (codeMatch) return NextResponse.json({ reply: await link(chatId, codeMatch[1]) });
    return NextResponse.json({ reply: NOT_LINKED_REPLY, linked: false });
  }

  try {
    if (audio) {
      const heard = await transcribe(audio, "voice.ogg", await loadKnownItems(books.db, books.userId));
      text = heard.text;
      if (!text) return NextResponse.json({ reply: "I couldn't hear that clearly. Please try again." });
    }
    if (!text) return NextResponse.json({ reply: helpText() });

    const command = text.toLowerCase().split(/\s+/)[0];
    if (command === "/start" || command === "/help") return NextResponse.json({ reply: helpText() });
    if (command === "/summary") return NextResponse.json({ reply: await writeSummary(books) });
    if (command === "/month") return NextResponse.json({ reply: await monthReply(books, "this-month") });
    if (command === "/undo") return NextResponse.json({ reply: await undo(books.userId) });

    if (/^(same|same price|same prices|no change|nothing change|e still be the same|still the same)\.?!?$/i.test(text)) {
      await books.db.from("profiles").update({ prices_checked_on: lagosDate() }).eq("id", books.userId);
      return NextResponse.json({ reply: "Got it 👍 I'll keep using the same cost prices today." });
    }

    const followUp = books.pending;
    const [recent, knownItems] = await Promise.all([
      loadRecentBatch(books.db, books.userId),
      loadKnownItems(books.db, books.userId),
    ]);
    const parsed = await parseEntries(text, followUp, {
      knownItems,
      recent: recent.map((e) => ({
        type: e.type,
        amount_naira: e.amount_kobo / 100,
        item: e.item,
        quantity: e.quantity,
        unit: e.unit,
        category: e.category,
      })),
    });

    // 1. Fixes to what was just saved ("turkey not toki", "it was 3 cartons").
    const fixes = await applyCorrections(books.db, books.userId, recent, parsed.corrections);

    // 2. New entries and price updates.
    let rows: Awaited<ReturnType<typeof saveWithCosts>>["rows"] = [];
    let newCosts: Awaited<ReturnType<typeof saveWithCosts>>["newCosts"] = [];
    if (parsed.entries.length > 0 || parsed.price_updates.length > 0) {
      ({ rows, newCosts } = await saveWithCosts(books.db, books.userId, parsed.entries, parsed.price_updates, "telegram", text));
      if (parsed.price_updates.length > 0) {
        await books.db.from("profiles").update({ prices_checked_on: lagosDate() }).eq("id", books.userId);
      }
    }

    if (fixes.length || rows.length || newCosts.length) {
      await rememberQuestion(books, parsed.needs_clarification, text, followUp, rows.map((r) => `${formatNaira(r.amount_kobo)} ${entryLabel(r)}`));
      const t = totals(await todaysEntries(books.db, books.userId));
      const lines = rows.map((e) => {
        const profit =
          e.type === "sale" && e.cost_kobo != null ? `  (profit ${formatNaira(e.amount_kobo - e.cost_kobo)})` : "";
        return `${e.type === "sale" ? "➕" : "➖"} ${formatNaira(e.amount_kobo)}  ${entryLabel(e)}${profit}`;
      });
      const priceLines = newCosts.map((c) => `🏷️ ${c.item}: ${formatNaira(c.unit_cost_kobo)}${c.unit ? ` per ${c.unit}` : ""}`);
      const missingCost = rows.find((e) => e.type === "sale" && e.cost_kobo == null && e.item);
      const reply = [
        audio ? `🎤 I heard: "${text}"` : null,
        fixes.length ? "Corrected ✅" : null,
        ...fixes.map((f) => `• ${f}`),
        fixes.length && rows.length ? "" : null,
        rows.length ? "Saved to your books ✅" : null,
        ...lines,
        priceLines.length ? (rows.length ? "\nCost price noted:" : "Cost prices updated ✅") : null,
        ...priceLines,
        `\nToday: sales ${formatNaira(t.sales)} · profit ${formatNaira(t.profit)}${t.personal ? `\nTaken for yourself: ${formatNaira(t.personal)} → left to grow your business: ${t.leftToGrow < 0 ? "−" : ""}${formatNaira(Math.abs(t.leftToGrow))}${t.leftToGrow < 0 ? "\n⚠️ You took more than the business made today. That money is coming from your capital." : ""}` : ""}`,
        missingCost && !parsed.needs_clarification
          ? `\n❓ How much does one ${missingCost.unit ?? ""} ${missingCost.item} cost you? Reply like "${missingCost.item} 7,000 per ${missingCost.unit ?? "piece"}".`
          : null,
        parsed.needs_clarification ? `\n❓ ${parsed.needs_clarification}` : null,
        '\nWrong? Just tell me, like "turkey not toki" or "it was 18k". Or send /undo.',
      ]
        .filter((l) => l !== null)
        .join("\n");
      return NextResponse.json({ reply, saved: rows.length, fixed: fixes.length, prices: newCosts.length });
    }

    if (parsed.needs_clarification) {
      await rememberQuestion(books, parsed.needs_clarification, text, followUp, []);
      return NextResponse.json({ reply: parsed.needs_clarification });
    }
    if (followUp) await rememberQuestion(books, null, text, null, []);

    // Not a sale or expense: treat it as a question about the books.
    return NextResponse.json({ reply: await answerQuestion(books, text) });
  } catch (err) {
    console.error("bot message failed", err);
    return NextResponse.json({
      reply: "Sorry, something went wrong on my side. Please try again in a minute.",
    });
  }
}

/** Today's entries straight from the database (after any changes in this message). */
async function todaysEntries(db: ReturnType<typeof createAdminClient>, userId: string) {
  const { data } = await db
    .from("entries")
    .select("type, amount_kobo, cost_kobo, category")
    .eq("user_id", userId)
    .gte("occurred_at", startOfLagosDay().toISOString());
  return (data ?? []) as { type: "sale" | "expense"; amount_kobo: number; cost_kobo: number | null; category: string | null }[];
}

/** Remember (or clear) the question we just asked, so a short reply like "47k" can finish the entry. */
async function rememberQuestion(
  books: { db: ReturnType<typeof createAdminClient>; userId: string },
  question: string | null,
  text: string,
  followUp: FollowUp | null,
  savedNow: string[],
) {
  const pending = question
    ? {
        previous: followUp ? `${followUp.previous} … ${text}` : text,
        question,
        alreadySaved: [...(followUp?.alreadySaved ?? []), ...savedNow].slice(-20),
      }
    : null;
  await books.db
    .from("profiles")
    .update({ bot_pending: pending, bot_pending_at: pending ? new Date().toISOString() : null })
    .eq("id", books.userId);
}

/** "/month": this month so far, from the same report code as the web app. */
async function monthReply(
  books: { db: ReturnType<typeof createAdminClient>; userId: string; businessName: string; language: string },
  key: "this-month",
) {
  const period = resolvePeriod(key);
  const [entries, prev] = await Promise.all([
    fetchEntriesBetween(books.db, period.start, period.end, books.userId),
    fetchEntriesBetween(books.db, period.prevStart, period.prevEnd, books.userId),
  ]);
  if (entries.length === 0) return `Nothing recorded for ${period.label} yet.`;
  const report = buildReport(period, entries, prev);
  return periodRecap(report, books);
}

async function link(chatId: string, rawCode: string): Promise<string> {
  const db = createAdminClient();
  const code = rawCode.toUpperCase();
  const { data: profile } = await db
    .from("profiles")
    .select("id, business_name, link_code_expires_at")
    .eq("link_code", code)
    .maybeSingle();
  if (!profile || !profile.link_code_expires_at || new Date(profile.link_code_expires_at) < new Date()) {
    return "That code didn't work or has expired. Get a new code in the app under Insights → Connect Telegram.";
  }
  await db.from("profiles").update({ telegram_chat_id: null }).eq("telegram_chat_id", chatId);
  await db
    .from("profiles")
    .update({ telegram_chat_id: chatId, link_code: null, link_code_expires_at: null })
    .eq("id", profile.id);
  return `Connected to ${profile.business_name} ✅\n\n${helpText()}`;
}

async function undo(userId: string): Promise<string> {
  const db = createAdminClient();
  const { data: last } = await db
    .from("entries")
    .select("created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!last) return "There's nothing to undo.";
  const { data: removed } = await db
    .from("entries")
    .delete()
    .eq("user_id", userId)
    .eq("created_at", last.created_at)
    .select("type, amount_kobo, item, quantity, unit, category, note");
  if (!removed?.length) return "There's nothing to undo.";
  return `Removed ↩️\n${removed.map((e) => `${formatNaira(e.amount_kobo)}  ${entryLabel(e)}`).join("\n")}`;
}

function helpText() {
  return [
    "Send me a voice note or text, like:",
    '• "I sell 6 carton chicken 45k"',
    '• "I pay 3k for transport"',
    "",
    'Ask questions: "How much I spend this week?"',
    "/summary — today's recap",
    "/month — this month so far",
    "/undo — remove the last thing you saved",
  ].join("\n");
}
