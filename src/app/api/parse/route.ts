import { NextResponse } from "next/server";
import { loadKnownItems } from "@/lib/costs";
import { createClient } from "@/lib/supabase/server";
import { parseEntries, ParseUnavailableError, type FollowUp } from "@/lib/parse";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const text = typeof body?.text === "string" ? body.text.trim() : "";
  if (!text) {
    return NextResponse.json({ error: "Type what you sold or spent." }, { status: 400 });
  }
  if (text.length > 1000) {
    return NextResponse.json({ error: "That's too long. Try a shorter message." }, { status: 400 });
  }

  try {
    const f = body?.followUp;
    const followUp: FollowUp | null =
      f && typeof f.previous === "string" && typeof f.question === "string"
        ? {
            previous: f.previous.slice(0, 1000),
            question: f.question.slice(0, 300),
            alreadySaved: Array.isArray(f.alreadySaved) ? f.alreadySaved.slice(0, 20).map((x: unknown) => String(x).slice(0, 120)) : [],
          }
        : null;
    const knownItems = await loadKnownItems(supabase, user.id);
    const result = await parseEntries(text, followUp, { knownItems });
    return NextResponse.json(result);
  } catch (err) {
    console.error("parse failed", err);
    const unavailable = err instanceof ParseUnavailableError;
    return NextResponse.json(
      {
        error: unavailable
          ? "The AI helper isn't switched on yet. You can add the entry by hand."
          : "The AI helper couldn't read that right now. You can add the entry by hand.",
        manual: true,
      },
      { status: 503 },
    );
  }
}
