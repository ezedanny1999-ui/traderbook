import { NextResponse } from "next/server";
import { answerQuestion, writeSummary } from "@/lib/agent";
import { checkBotAuth, loadBooksForChat, NOT_LINKED_REPLY } from "@/lib/bot";
import { entryLabel, formatNaira, startOfLagosDay, totals } from "@/lib/money";
import { parseEntries } from "@/lib/parse";
import { createAdminClient } from "@/lib/supabase/admin";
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
      const heard = await transcribe(audio, "voice.ogg");
      text = heard.text;
      if (!text) return NextResponse.json({ reply: "I couldn't hear that clearly. Please try again." });
    }
    if (!text) return NextResponse.json({ reply: helpText() });

    const command = text.toLowerCase().split(/\s+/)[0];
    if (command === "/start" || command === "/help") return NextResponse.json({ reply: helpText() });
    if (command === "/summary") return NextResponse.json({ reply: await writeSummary(books) });
    if (command === "/undo") return NextResponse.json({ reply: await undo(books.userId) });

    const parsed = await parseEntries(text);
    if (parsed.entries.length > 0) {
      const rows = parsed.entries.map((e) => ({
        user_id: books.userId,
        type: e.type,
        amount_kobo: Math.round(e.amount_naira * 100),
        item: e.item,
        quantity: e.quantity,
        unit: e.unit,
        category: e.category,
        note: e.note,
        source: "telegram",
        raw_input: text.slice(0, 1000),
      }));
      const { error } = await books.db.from("entries").insert(rows);
      if (error) throw error;

      const todayStart = startOfLagosDay().getTime();
      const today = [
        ...books.entries.filter((e) => new Date(e.occurred_at).getTime() >= todayStart),
        ...rows,
      ];
      const t = totals(today);
      const lines = parsed.entries.map(
        (e) =>
          `${e.type === "sale" ? "➕" : "➖"} ${formatNaira(e.amount_naira * 100)}  ${entryLabel(e)}`,
      );
      const reply = [
        audio ? `🎤 I heard: "${text}"` : null,
        "Saved to your books ✅",
        ...lines,
        "",
        `Today: in ${formatNaira(t.sales)} · out ${formatNaira(t.expenses)} · profit ${formatNaira(t.profit)}`,
        parsed.needs_clarification ? `\n❓ ${parsed.needs_clarification}` : null,
        "Wrong? Send /undo",
      ]
        .filter((l) => l !== null)
        .join("\n");
      return NextResponse.json({ reply, saved: parsed.entries.length });
    }

    if (parsed.needs_clarification) {
      return NextResponse.json({ reply: parsed.needs_clarification });
    }

    // Not a sale or expense: treat it as a question about the books.
    return NextResponse.json({ reply: await answerQuestion(books, text) });
  } catch (err) {
    console.error("bot message failed", err);
    return NextResponse.json({
      reply: "Sorry, something went wrong on my side. Please try again in a minute.",
    });
  }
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
    "/undo — remove the last thing you saved",
  ].join("\n");
}
