import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { parseEntries, ParseUnavailableError } from "@/lib/parse";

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
    const result = await parseEntries(text);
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
