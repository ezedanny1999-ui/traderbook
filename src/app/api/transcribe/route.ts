import { NextResponse } from "next/server";
import { loadKnownItems } from "@/lib/costs";
import { createClient } from "@/lib/supabase/server";
import { transcribe, TranscribeUnavailableError } from "@/lib/transcribe";

const MAX_BYTES = 4 * 1024 * 1024; // stay under Vercel's request body limit

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  }

  const form = await request.formData().catch(() => null);
  const audio = form?.get("audio");
  if (!(audio instanceof Blob) || audio.size === 0) {
    return NextResponse.json({ error: "No recording received. Try again." }, { status: 400 });
  }
  if (audio.size > MAX_BYTES) {
    return NextResponse.json({ error: "That recording is too long. Keep it under a minute." }, { status: 400 });
  }

  const type = audio.type || "audio/webm";
  const ext = type.includes("mp4") || type.includes("m4a") || type.includes("aac")
    ? "m4a"
    : type.includes("ogg")
      ? "ogg"
      : type.includes("wav")
        ? "wav"
        : "webm";

  try {
    const result = await transcribe(audio, `note.${ext}`, await loadKnownItems(supabase, user.id));
    if (!result.text) {
      return NextResponse.json({ error: "I couldn't hear anything. Try again a bit louder." }, { status: 422 });
    }
    return NextResponse.json(result);
  } catch (err) {
    console.error("transcribe failed", err);
    return NextResponse.json(
      {
        error:
          err instanceof TranscribeUnavailableError
            ? "Voice isn't switched on yet. Please type it instead."
            : "I couldn't understand the recording. Please type it instead.",
      },
      { status: 503 },
    );
  }
}
