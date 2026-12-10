import { NextResponse } from "next/server";
import { writeSummary } from "@/lib/agent";
import { loadBooks } from "@/lib/data";

export async function POST() {
  const books = await loadBooks();
  if (!books) return NextResponse.json({ error: "Please sign in again." }, { status: 401 });
  try {
    return NextResponse.json({ summary: await writeSummary(books) });
  } catch (err) {
    console.error("summary failed", err);
    return NextResponse.json(
      { error: "The AI helper is not available right now. Try again in a minute." },
      { status: 503 },
    );
  }
}
